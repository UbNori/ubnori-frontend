import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './ApiError';
import { createApiClient } from './client';
import { createSession } from './session';
import type { AuthResponse } from './types';

/** 실패해야 하는 호출의 오류를 꺼낸다. 성공하면 테스트가 실패한다. */
function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  return promise.then(
    () => {
      throw new Error('실패해야 하는 요청이 성공했습니다.');
    },
    (e: unknown) => e as ApiError,
  );
}

const BASE = 'http://api.test';

function auth(token: string): AuthResponse {
  return {
    userId: 1,
    nickname: '윷꾼',
    accountStatus: 'ACTIVE',
    accessToken: token,
    tokenType: 'Bearer',
    expiresIn: 1800,
  };
}

function ok(data?: unknown) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200 });
}

function fail(status: number, code: string, message = '실패', details?: unknown) {
  return new Response(JSON.stringify({ success: false, error: { code, message, details } }), {
    status,
  });
}

/** 주소·메서드별로 응답을 순서대로 내주는 가짜 fetch. */
function fakeFetch(handlers: Record<string, (() => Response | Promise<Response>)[]>) {
  const calls: { key: string; headers: Record<string, string>; init: RequestInit }[] = [];
  const fn = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(input.toString());
    const key = `${init.method ?? 'GET'} ${url.pathname}${url.search}`;
    calls.push({ key, headers: init.headers as Record<string, string>, init });
    const next = handlers[key]?.shift();
    if (!next) {
      throw new Error(`예상하지 못한 요청: ${key}`);
    }
    return next();
  });
  return { fn: fn as unknown as typeof fetch, calls, keys: () => calls.map((c) => c.key) };
}

function setup(handlers: Parameters<typeof fakeFetch>[0], token?: string) {
  const f = fakeFetch(handlers);
  const session = createSession();
  if (token) {
    session.set(auth(token));
  }
  const client = createApiClient({ baseUrl: BASE, fetch: f.fn, session, timeoutMs: 200 });
  return { client, session, ...f };
}

describe('응답 처리', () => {
  it('성공 응답은 data만 벗겨 돌려준다', async () => {
    const { client } = setup({ 'GET /api/universities': [() => ok([{ id: 1 }])] });

    await expect(client.get('/api/universities', { auth: false })).resolves.toEqual([{ id: 1 }]);
  });

  it('data가 없는 성공 응답은 undefined', async () => {
    const { client } = setup({ 'POST /api/auth/logout': [() => ok()] });

    await expect(
      client.post('/api/auth/logout', undefined, { auth: false }),
    ).resolves.toBeUndefined();
  });

  it('실패 응답은 서버의 코드·메시지·필드 오류를 담은 ApiError로 던진다', async () => {
    const { client } = setup({
      'POST /api/auth/signup': [
        () =>
          fail(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', [
            { field: 'nickname', reason: '2~12자여야 합니다.' },
          ]),
      ],
    });

    const error = await errorOf(client.post('/api/auth/signup', {}, { auth: false }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'INVALID_INPUT' });
    expect(error.message).toBe('입력값이 올바르지 않습니다.');
    expect(error.fieldErrors()).toEqual({ nickname: '2~12자여야 합니다.' });
  });

  it('JSON이 아닌 오류 응답(게이트웨이 HTML 등)은 UNKNOWN_ERROR로 안내한다', async () => {
    const { client } = setup({
      'GET /api/x': [() => new Response('<html>502</html>', { status: 502 })],
    });

    const error = await errorOf(client.get('/api/x', { auth: false }));

    expect(error).toMatchObject({ status: 502, code: 'UNKNOWN_ERROR' });
    expect(error.message).toContain('서버에 문제');
  });

  it('서버에 닿지 못하면 NETWORK_ERROR', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const client = createApiClient({ baseUrl: BASE, fetch: f });

    const error = await errorOf(client.get('/api/x', { auth: false }));

    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });

  it('응답이 너무 늦으면 TIMEOUT', async () => {
    const f = vi.fn(
      (_url: unknown, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('abort', 'AbortError')),
          );
        }),
    );
    const client = createApiClient({
      baseUrl: BASE,
      fetch: f as unknown as typeof fetch,
      timeoutMs: 20,
    });

    const error = await errorOf(client.get('/api/x', { auth: false }));

    expect(error).toMatchObject({ status: 0, code: 'TIMEOUT' });
  });

  it('호출한 쪽이 취소하면 ApiError로 바꾸지 않고 취소 오류를 그대로 던진다', async () => {
    const f = vi.fn(
      (_url: unknown, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('abort', 'AbortError')),
          );
        }),
    );
    const client = createApiClient({ baseUrl: BASE, fetch: f as unknown as typeof fetch });
    const controller = new AbortController();

    const pending = client.get('/api/x', { auth: false, signal: controller.signal }).then(
      () => null,
      (e: unknown) => e as Error,
    );
    controller.abort();

    const error = await pending;
    expect(error).not.toBeInstanceOf(ApiError);
    expect(error?.name).toBe('AbortError');
  });
});

describe('요청 만들기', () => {
  it('쿠키를 함께 보내고, 본문은 JSON, 쿼리는 undefined를 빼고 붙인다', async () => {
    const { client, calls } = setup({ 'POST /api/x?a=1': [() => ok()] });

    await client.post('/api/x', { name: '윷' }, { auth: false, query: { a: 1, b: undefined } });

    expect(calls[0]!.init.credentials).toBe('include');
    expect(calls[0]!.init.body).toBe('{"name":"윷"}');
    expect(calls[0]!.headers['Content-Type']).toBe('application/json');
  });

  it('로그인 상태면 Authorization 헤더를 붙이고, auth: false면 붙이지 않는다', async () => {
    const { client, calls } = setup(
      { 'GET /api/a': [() => ok()], 'GET /api/b': [() => ok()] },
      'tok-1',
    );

    await client.get('/api/a');
    await client.get('/api/b', { auth: false });

    expect(calls[0]!.headers.Authorization).toBe('Bearer tok-1');
    expect(calls[1]!.headers.Authorization).toBeUndefined();
  });
});

describe('401 재발급', () => {
  it('UNAUTHORIZED면 재발급한 뒤 새 토큰으로 원래 요청을 다시 보낸다', async () => {
    const { client, calls, session, keys } = setup(
      {
        'GET /api/me': [() => fail(401, 'UNAUTHORIZED'), () => ok({ nickname: '윷꾼' })],
        'POST /api/auth/refresh': [() => ok(auth('tok-2'))],
      },
      'tok-1',
    );

    await expect(client.get('/api/me')).resolves.toEqual({ nickname: '윷꾼' });

    expect(keys()).toEqual(['GET /api/me', 'POST /api/auth/refresh', 'GET /api/me']);
    expect(calls[1]!.headers.Authorization).toBeUndefined();
    expect(calls[2]!.headers.Authorization).toBe('Bearer tok-2');
    expect(session.getAccessToken()).toBe('tok-2');
  });

  it('동시에 여러 요청이 401을 받아도 재발급은 한 번만 보낸다', async () => {
    const { client, keys } = setup(
      {
        'GET /api/a': [() => fail(401, 'UNAUTHORIZED'), () => ok('a')],
        'GET /api/b': [() => fail(401, 'UNAUTHORIZED'), () => ok('b')],
        'GET /api/c': [() => fail(401, 'UNAUTHORIZED'), () => ok('c')],
        'POST /api/auth/refresh': [() => ok(auth('tok-2'))],
      },
      'tok-1',
    );

    const results = await Promise.all([
      client.get('/api/a'),
      client.get('/api/b'),
      client.get('/api/c'),
    ]);

    expect(results).toEqual(['a', 'b', 'c']);
    expect(keys().filter((k) => k.includes('refresh'))).toHaveLength(1);
  });

  it('이미 다른 요청이 재발급을 끝냈으면 또 재발급하지 않고 새 토큰으로 다시 보낸다', async () => {
    const { client, session, keys, calls } = setup(
      {
        'GET /api/a': [
          () => {
            // 이 요청이 오래 걸리는 사이 다른 곳에서 재발급이 끝난 상황.
            session.set(auth('tok-2'));
            return fail(401, 'UNAUTHORIZED');
          },
          () => ok('a'),
        ],
      },
      'tok-1',
    );

    await expect(client.get('/api/a')).resolves.toBe('a');

    expect(keys()).toEqual(['GET /api/a', 'GET /api/a']);
    expect(calls[1]!.headers.Authorization).toBe('Bearer tok-2');
  });

  it('재발급 뒤에도 401이면 더 반복하지 않고 실패한다', async () => {
    const { client, keys } = setup(
      {
        'GET /api/me': [() => fail(401, 'UNAUTHORIZED'), () => fail(401, 'UNAUTHORIZED')],
        'POST /api/auth/refresh': [() => ok(auth('tok-2'))],
      },
      'tok-1',
    );

    await expect(client.get('/api/me')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    expect(keys()).toHaveLength(3);
  });

  it('Refresh 토큰도 못 쓰면 로그아웃 처리하고 만료를 알리며 원래의 401을 던진다', async () => {
    const { client, session } = setup(
      {
        'GET /api/me': [() => fail(401, 'UNAUTHORIZED')],
        'POST /api/auth/refresh': [() => fail(401, 'INVALID_REFRESH_TOKEN')],
      },
      'tok-1',
    );
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await expect(client.get('/api/me')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    expect(session.getAuth()).toBeNull();
    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('재발급이 네트워크 오류로 실패하면 로그인 상태를 지우지 않는다', async () => {
    const { client, session, calls } = setup(
      {
        'GET /api/me': [() => fail(401, 'UNAUTHORIZED')],
        'POST /api/auth/refresh': [
          () => {
            throw new TypeError('Failed to fetch');
          },
        ],
      },
      'tok-1',
    );
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await expect(client.get('/api/me')).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    expect(session.getAccessToken()).toBe('tok-1');
    expect(onExpired).not.toHaveBeenCalled();
    expect(calls).toHaveLength(2);
  });

  it('로그인 전에 만료 알림은 울리지 않는다', async () => {
    const { client, session } = setup({
      'GET /api/me': [() => fail(401, 'UNAUTHORIZED')],
      'POST /api/auth/refresh': [() => fail(401, 'INVALID_REFRESH_TOKEN')],
    });
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await client.get('/api/me').catch(() => {});

    expect(onExpired).not.toHaveBeenCalled();
  });

  it.each([
    ['일반 접근 거부', 403, 'FORBIDDEN'],
    ['잘못된 로그인 정보', 401, 'INVALID_CREDENTIALS'],
  ])('%s는 재발급하지 않고 그대로 던진다', async (_name, status, code) => {
    const { client, keys } = setup({ 'GET /api/x': [() => fail(status, code)] }, 'tok-1');

    await expect(client.get('/api/x')).rejects.toMatchObject({ status, code });

    expect(keys()).toEqual(['GET /api/x']);
  });

  it('auth: false 요청은 401이어도 재발급하지 않는다', async () => {
    const { client, keys } = setup({ 'POST /api/auth/login': [() => fail(401, 'UNAUTHORIZED')] });

    await client.post('/api/auth/login', {}, { auth: false }).catch(() => {});

    expect(keys()).toEqual(['POST /api/auth/login']);
  });
});

describe('도중에 바뀐 계정 상태', () => {
  it('인증이 필요하다는 거부를 받으면 최신 상태를 받아 와 세션을 갱신하고, 오류는 그대로 던진다', async () => {
    const reviewing: AuthResponse = { ...auth('tok-2'), accountStatus: 'UNDER_REVIEW' };
    const { client, session, keys } = setup(
      {
        'GET /api/lobby': [() => fail(403, 'VERIFICATION_REQUIRED')],
        'POST /api/auth/refresh': [() => ok(reviewing)],
      },
      'tok-1',
    );

    await expect(client.get('/api/lobby')).rejects.toMatchObject({ code: 'VERIFICATION_REQUIRED' });

    await vi.waitFor(() => expect(session.getAuth()?.accountStatus).toBe('UNDER_REVIEW'));
    expect(keys()).toEqual(['GET /api/lobby', 'POST /api/auth/refresh']);
  });

  it('여러 요청이 동시에 거부돼도 상태 갱신은 한 번만 보낸다', async () => {
    const { client, keys } = setup(
      {
        'GET /api/a': [() => fail(403, 'VERIFICATION_REQUIRED')],
        'GET /api/b': [() => fail(403, 'VERIFICATION_REQUIRED')],
        'POST /api/auth/refresh': [() => ok(auth('tok-2'))],
      },
      'tok-1',
    );

    await Promise.all([client.get('/api/a').catch(() => {}), client.get('/api/b').catch(() => {})]);
    await vi.waitFor(() => expect(keys()).toContain('POST /api/auth/refresh'));

    expect(keys().filter((k) => k.includes('refresh'))).toHaveLength(1);
  });

  it('로그인하지 않은 채 받은 거부로는 상태 갱신을 시도하지 않는다', async () => {
    const { client, keys } = setup({ 'GET /api/a': [() => fail(403, 'VERIFICATION_REQUIRED')] });

    await client.get('/api/a').catch(() => {});

    expect(keys()).toEqual(['GET /api/a']);
  });

  it('도중에 정지되면 로그인 상태를 끝내고 정지 사유로 알린다', async () => {
    const { client, session } = setup(
      { 'GET /api/a': [() => fail(403, 'ACCOUNT_SUSPENDED')] },
      'tok-1',
    );
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await expect(client.get('/api/a')).rejects.toMatchObject({ code: 'ACCOUNT_SUSPENDED' });

    expect(session.getAuth()).toBeNull();
    expect(onExpired).toHaveBeenCalledWith('suspended');
  });

  it('재발급 때 정지된 계정으로 확인되면 로그인 상태를 끝내고 정지 사유로 알린다', async () => {
    const { client, session } = setup(
      {
        'GET /api/a': [() => fail(401, 'UNAUTHORIZED')],
        'POST /api/auth/refresh': [() => fail(403, 'ACCOUNT_SUSPENDED')],
      },
      'tok-1',
    );
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await client.get('/api/a').catch(() => {});

    expect(session.getAuth()).toBeNull();
    expect(onExpired).toHaveBeenCalledWith('suspended');
  });

  it('만료로 끝난 경우의 사유는 expired', async () => {
    const { client, session } = setup(
      {
        'GET /api/a': [() => fail(401, 'UNAUTHORIZED')],
        'POST /api/auth/refresh': [() => fail(401, 'INVALID_REFRESH_TOKEN')],
      },
      'tok-1',
    );
    const onExpired = vi.fn();
    session.onExpired(onExpired);

    await client.get('/api/a').catch(() => {});

    expect(onExpired).toHaveBeenCalledWith('expired');
  });
});

describe('로그인 상태 복원', () => {
  it('쿠키가 유효하면 회원 정보를 돌려주고 세션에 담는다', async () => {
    const { client, session } = setup({ 'POST /api/auth/refresh': [() => ok(auth('tok-9'))] });

    await expect(client.restoreSession()).resolves.toMatchObject({ nickname: '윷꾼' });

    expect(session.getAccessToken()).toBe('tok-9');
  });

  it('쿠키가 없거나 만료됐으면 null', async () => {
    const { client } = setup({
      'POST /api/auth/refresh': [() => fail(401, 'INVALID_REFRESH_TOKEN')],
    });

    await expect(client.restoreSession()).resolves.toBeNull();
  });

  it('그 사이 정지된 계정이면 로그인되지 않은 것으로 본다', async () => {
    const { client } = setup({ 'POST /api/auth/refresh': [() => fail(403, 'ACCOUNT_SUSPENDED')] });

    await expect(client.restoreSession()).resolves.toBeNull();
  });

  it('서버 오류는 "로그인 안 됨"으로 오해하지 않고 던진다', async () => {
    const { client } = setup({ 'POST /api/auth/refresh': [() => fail(500, 'INTERNAL_ERROR')] });

    await expect(client.restoreSession()).rejects.toMatchObject({ status: 500 });
  });
});
