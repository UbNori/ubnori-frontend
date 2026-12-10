import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type AuthResponse } from '@/shared/api';
import { freshAccessToken } from './token';

const NOW = 1_700_000_000_000;

/** 서명은 보지 않으므로 payload(exp)만 맞으면 된다. */
function jwt(expSeconds: number | null): string {
  const claims = expSeconds === null ? { sub: '1' } : { sub: '1', exp: expSeconds };
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `header.${payload}.signature`;
}

function auth(accessToken: string): AuthResponse {
  return {
    userId: 1,
    nickname: '윷꾼',
    accountStatus: 'ACTIVE',
    accessToken,
    tokenType: 'Bearer',
    expiresIn: 1800,
  };
}

function signIn(token: string) {
  vi.spyOn(api.session, 'getAccessToken').mockReturnValue(token);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('freshAccessToken', () => {
  it('만료가 넉넉하면 지금 토큰을 쓴다', async () => {
    vi.useFakeTimers({ now: NOW });
    signIn(jwt(NOW / 1000 + 600));
    const restore = vi.spyOn(api, 'restoreSession');

    await expect(freshAccessToken(false)).resolves.toBe(jwt(NOW / 1000 + 600));
    expect(restore).not.toHaveBeenCalled();
  });

  it('만료가 60초 안이면 재발급한 토큰을 쓴다', async () => {
    vi.useFakeTimers({ now: NOW });
    signIn(jwt(NOW / 1000 + 30));
    vi.spyOn(api, 'restoreSession').mockResolvedValue(auth('renewed'));

    await expect(freshAccessToken(false)).resolves.toBe('renewed');
  });

  it('만료를 읽을 수 없으면 재발급한다', async () => {
    signIn(jwt(null));
    vi.spyOn(api, 'restoreSession').mockResolvedValue(auth('renewed'));

    await expect(freshAccessToken(false)).resolves.toBe('renewed');
  });

  it('forceRefresh면 항상 재발급한다', async () => {
    vi.useFakeTimers({ now: NOW });
    signIn(jwt(NOW / 1000 + 600));
    const restore = vi.spyOn(api, 'restoreSession').mockResolvedValue(auth('renewed'));

    await expect(freshAccessToken(true)).resolves.toBe('renewed');
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('토큰이 없으면 재발급하지 않고 null', async () => {
    vi.spyOn(api.session, 'getAccessToken').mockReturnValue(null);
    const restore = vi.spyOn(api, 'restoreSession');

    await expect(freshAccessToken(false)).resolves.toBeNull();
    expect(restore).not.toHaveBeenCalled();
  });

  it('재발급이 null이면 null', async () => {
    signIn(jwt(null));
    vi.spyOn(api, 'restoreSession').mockResolvedValue(null);

    await expect(freshAccessToken(false)).resolves.toBeNull();
  });

  it('재발급이 네트워크 오류로 실패하면 그대로 던진다(로그인이 풀린 것이 아니다)', async () => {
    signIn(jwt(null));
    vi.spyOn(api, 'restoreSession').mockRejectedValue(new Error('network'));

    await expect(freshAccessToken(false)).rejects.toThrow('network');
  });
});
