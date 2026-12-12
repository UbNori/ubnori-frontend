import { describe, expect, it, vi } from 'vitest';
import { createSession, type AuthResponse } from '@/shared/api';
import { clearCacheOnUserChange } from './clearCacheOnUserChange';

const member = (userId: number, accessToken = 't'): AuthResponse => ({
  userId,
  nickname: `회원${userId}`,
  accountStatus: 'ACTIVE',
  accessToken,
  tokenType: 'Bearer',
  expiresIn: 1800,
});

function watch(session = createSession()) {
  const clear = vi.fn();
  const stop = clearCacheOnUserChange(session, { clear });
  return { session, clear, stop };
}

describe('clearCacheOnUserChange', () => {
  it('처음 로그인하거나 같은 회원의 토큰을 갱신할 때는 비우지 않는다', () => {
    const { session, clear } = watch();

    session.set(member(1));
    session.set(member(1, '갱신'));

    expect(clear).not.toHaveBeenCalled();
  });

  it('로그아웃하면 한 번 비우고, 그 뒤 다른 회원이 로그인해도 더 비우지 않는다', () => {
    const { session, clear } = watch();
    session.set(member(1));

    session.clear();
    expect(clear).toHaveBeenCalledTimes(1);

    session.set(member(2));
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('세션이 만료돼도, 로그아웃 없이 다른 회원으로 바뀌어도 비운다', () => {
    const { session, clear } = watch();
    session.set(member(1));
    session.expire();
    expect(clear).toHaveBeenCalledTimes(1);

    session.set(member(2));
    session.set(member(3));
    expect(clear).toHaveBeenCalledTimes(2);
  });

  it('지켜보기 시작할 때 이미 로그인해 있으면 그 회원의 로그아웃에서 비운다', () => {
    const session = createSession();
    session.set(member(1));
    const { clear } = watch(session);

    session.clear();

    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('해제한 뒤에는 비우지 않는다', () => {
    const { session, clear, stop } = watch();
    session.set(member(1));

    stop();
    session.clear();

    expect(clear).not.toHaveBeenCalled();
  });
});
