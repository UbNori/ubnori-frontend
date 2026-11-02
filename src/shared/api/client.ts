import { env } from '@/shared/config/env';
import { ApiError } from './ApiError';
import { createSession, type Session } from './session';
import type { ApiEnvelope, AuthResponse } from './types';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  /** JSON으로 보낼 본문. */
  body?: unknown;
  /** 쿼리 문자열. undefined인 값은 뺀다. */
  query?: Record<string, string | number | boolean | undefined>;
  /** TanStack Query가 넘겨 주는 취소 신호. 취소되면 AbortError를 그대로 던진다. */
  signal?: AbortSignal;
  /** false면 로그인 토큰을 붙이지 않고 401이어도 재발급하지 않는다(로그인·가입 같은 공개 API). */
  auth?: boolean;
}

export interface ApiClientConfig {
  baseUrl: string;
  fetch?: typeof fetch;
  session?: Session;
  timeoutMs?: number;
}

export interface ApiClient {
  request<T = void>(path: string, options?: RequestOptions): Promise<T>;
  get<T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  post<T = void>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T>;
  put<T = void>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T>;
  patch<T = void>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'method' | 'body'>,
  ): Promise<T>;
  delete<T = void>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>): Promise<T>;
  /**
   * 새로고침 직후 로그인 상태를 복원한다. 쿠키의 Refresh 토큰이 유효하면 회원 정보를, 로그인한 적이
   * 없거나 만료됐으면 null을 돌려준다. 서버·네트워크 오류는 "로그인 안 됨"으로 오해하지 않도록 그대로 던진다.
   */
  restoreSession(): Promise<AuthResponse | null>;
  session: Session;
}

const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * 백엔드 API 클라이언트.
 * - 응답의 공통 형식({success, data | error})을 벗겨 data만 돌려주고, 실패는 ApiError로 던진다.
 * - 로그인 토큰(Access)을 붙이고, 401(UNAUTHORIZED)이면 쿠키의 Refresh 토큰으로 재발급한 뒤 **한 번만** 재시도한다.
 * - 재발급은 동시에 하나만 보낸다. Refresh 토큰은 한 번 쓰면 폐기되므로, 요청 여럿이 동시에 401을 받아
 *   각자 재발급하면 먼저 간 것만 성공하고 나머지가 실패해 멀쩡한 로그인이 풀린다.
 */
export function createApiClient(config: ApiClientConfig): ApiClient {
  const baseUrl = config.baseUrl;
  const fetchFn = config.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const session = config.session ?? createSession();
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
    const { method = 'GET', body, query, signal } = options;

    const url = new URL(baseUrl + path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const timeout = AbortSignal.timeout(timeoutMs);
    let response: Response;
    try {
      response = await fetchFn(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        // Refresh 토큰 쿠키(HttpOnly)를 주고받으려면 필요하다.
        credentials: 'include',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      if (timeout.aborted) {
        throw new ApiError(0, 'TIMEOUT', '서버 응답이 너무 늦습니다. 잠시 후 다시 시도해 주세요.');
      }
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        '서버에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요.',
      );
    }

    return parse<T>(response);
  }

  async function parse<T>(response: Response): Promise<T> {
    const text = await response.text();
    let envelope: ApiEnvelope<T> | null = null;
    try {
      envelope = text ? (JSON.parse(text) as ApiEnvelope<T>) : null;
    } catch {
      // 프록시나 게이트웨이가 주는 HTML 오류 페이지 등. 아래에서 알 수 없는 오류로 처리한다.
    }

    if (response.ok) {
      return envelope?.data as T;
    }
    if (envelope?.error) {
      const { code, message, details } = envelope.error;
      throw new ApiError(response.status, code, message, details);
    }
    throw new ApiError(
      response.status,
      'UNKNOWN_ERROR',
      response.status >= 500
        ? '서버에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.'
        : '요청을 처리하지 못했습니다.',
    );
  }

  // 진행 중인 재발급. 있으면 새로 보내지 않고 이것을 함께 기다린다.
  let refreshing: Promise<AuthResponse> | null = null;

  function refresh(): Promise<AuthResponse> {
    refreshing ??= send<AuthResponse>('/api/auth/refresh', { method: 'POST' }, null)
      .then((auth) => {
        session.set(auth);
        return auth;
      })
      .catch((error: unknown) => {
        // Refresh 토큰이 못 쓰게 된 경우에만 로그아웃 처리한다. 네트워크·서버 오류는 일시적일 수 있어 로그인을 유지한다.
        if (error instanceof ApiError && error.status === 401) {
          session.expire('expired');
        } else if (error instanceof ApiError && error.code === 'ACCOUNT_SUSPENDED') {
          // 서버가 쿠키를 지웠고 이 계정은 더 이어갈 수 없다.
          session.expire('suspended');
        }
        throw error;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  }

  /**
   * 로그인한 상태에서 403으로 거부됐을 때, 화면이 가진 계정 정보와 서버의 판단이 어긋난 것이므로 바로잡는다.
   * - ACCOUNT_SUSPENDED: 도중에 정지됐다. 이 기기의 로그인 상태를 끝낸다.
   * - VERIFICATION_REQUIRED: 인증 상태가 달라졌다(반려·재심사 등). 재발급으로 최신 상태를 받아 오면
   *   화면의 상태가 바뀌어 라우트 가드가 알맞은 화면으로 보낸다.
   * 오류 자체는 호출한 쪽에도 그대로 던져진다.
   */
  function handleDenied(error: ApiError) {
    if (error.status !== 403) {
      return;
    }
    if (error.code === 'ACCOUNT_SUSPENDED') {
      session.expire('suspended');
    } else if (error.code === 'VERIFICATION_REQUIRED' && session.getAuth()) {
      refresh().catch(() => {});
    }
  }

  async function request<T = void>(path: string, options: RequestOptions = {}): Promise<T> {
    if (options.auth === false) {
      return send<T>(path, options, null);
    }

    const usedToken = session.getAccessToken();
    try {
      return await send<T>(path, options, usedToken);
    } catch (error) {
      if (error instanceof ApiError) {
        handleDenied(error);
      }
      if (!(error instanceof ApiError) || error.status !== 401 || error.code !== 'UNAUTHORIZED') {
        throw error;
      }
      // 다른 요청이 이미 재발급을 끝냈다면(토큰이 바뀌어 있다면) 또 재발급하지 않고 새 토큰으로 재시도만 한다.
      const current = session.getAccessToken();
      let token = current;
      if (current === null || current === usedToken) {
        try {
          token = (await refresh()).accessToken;
        } catch {
          // 재발급에 실패했으면 원래의 401을 보여 준다. 만료 처리(로그아웃)는 refresh 안에서 끝났다.
          throw error;
        }
      }
      return send<T>(path, options, token);
    }
  }

  const withBody =
    (method: Method) =>
    <T = void>(
      path: string,
      body?: unknown,
      options: Omit<RequestOptions, 'method' | 'body'> = {},
    ) =>
      request<T>(path, { ...options, method, body });

  return {
    request,
    get: (path, options) => request(path, { ...options, method: 'GET' }),
    post: withBody('POST'),
    put: withBody('PUT'),
    patch: withBody('PATCH'),
    delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
    async restoreSession() {
      try {
        return await refresh();
      } catch (error) {
        // 쿠키가 없거나 만료됐거나(401), 그 사이 정지된(403) 경우는 로그인되지 않은 것으로 본다.
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.code === 'ACCOUNT_SUSPENDED')
        ) {
          return null;
        }
        throw error;
      }
    },
    session,
  };
}

/** 앱 전체가 쓰는 클라이언트. */
export const api = createApiClient({ baseUrl: env.apiBaseUrl });
