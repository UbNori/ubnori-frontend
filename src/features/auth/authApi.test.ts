import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, type AuthResponse } from '@/shared/api';
import { homePathFor, login, logout, signup } from './authApi';

const auth: AuthResponse = {
  userId: 1,
  nickname: '윷꾼',
  accountStatus: 'PENDING_VERIFICATION',
  accessToken: 'tok-1',
  tokenType: 'Bearer',
  expiresIn: 1800,
};

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

describe('로그인', () => {
  it('토큰 없이 요청하고(이메일 앞뒤 공백 제거), 성공하면 세션에 담는다', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue(auth);

    await login({ email: ' a@b.co ', password: 'pw' });

    expect(post).toHaveBeenCalledWith(
      '/api/auth/login',
      { email: 'a@b.co', password: 'pw' },
      { auth: false },
    );
    expect(api.session.getAccessToken()).toBe('tok-1');
  });

  it('실패하면 세션을 건드리지 않고 오류를 던진다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', '틀림'));

    await expect(login({ email: 'a@b.co', password: 'x' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(api.session.getAuth()).toBeNull();
  });
});

describe('가입', () => {
  const request = { email: 'a@b.co', password: 'Passw0rd1', nickname: '윷꾼' };

  it('가입한 뒤 같은 정보로 로그인해 로그인 상태를 돌려준다', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValueOnce({ userId: 1 })
      .mockResolvedValueOnce(auth);

    await expect(signup(request)).resolves.toEqual(auth);

    expect(post.mock.calls.map((c) => c[0])).toEqual(['/api/auth/signup', '/api/auth/login']);
    expect(api.session.getAccessToken()).toBe('tok-1');
  });

  it('가입 자체가 실패하면 오류를 던지고 로그인은 시도하지 않는다', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockRejectedValue(new ApiError(409, 'EMAIL_ALREADY_EXISTS', '중복'));

    await expect(signup(request)).rejects.toMatchObject({ code: 'EMAIL_ALREADY_EXISTS' });
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('가입은 됐는데 자동 로그인만 실패하면 오류 대신 null을 돌려준다', async () => {
    vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ userId: 1 })
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '끊김'));

    await expect(signup(request)).resolves.toBeNull();
  });
});

describe('로그아웃', () => {
  it('서버 요청이 실패해도 이 기기의 로그인 상태는 지운다', async () => {
    api.session.set(auth);
    vi.spyOn(api, 'post').mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', '끊김'));

    await expect(logout()).rejects.toBeInstanceOf(ApiError);

    expect(api.session.getAuth()).toBeNull();
  });
});

describe('상태별 시작 화면', () => {
  it.each([
    ['ACTIVE', '/lobby'],
    ['PENDING_VERIFICATION', '/onboarding'],
    ['UNDER_REVIEW', '/onboarding'],
    ['REJECTED', '/onboarding'],
    ['SUSPENDED', '/'],
  ] as const)('%s는 %s로 보낸다', (status, path) => {
    expect(homePathFor(status)).toBe(path);
  });
});
