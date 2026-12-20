import { describe, expect, it, vi } from 'vitest';
import { createSession } from './session';
import type { AuthResponse } from './types';

const auth = (accessToken: string): AuthResponse => ({
  userId: 1,
  nickname: '윷꾼',
  accountStatus: 'ACTIVE',
  accessToken,
  tokenType: 'Bearer',
  expiresIn: 1800,
});

describe('만료 미루기', () => {
  it('미뤄 둔 동안에는 로그인이 유지되고, 모두 풀면 그때 한 번 알린다', () => {
    const session = createSession();
    const expired = vi.fn();
    session.onExpired(expired);
    session.set(auth('a'));
    const first = session.holdExpiry();
    const second = session.holdExpiry();

    session.expire('suspended');
    first();
    expect(session.getAuth()).not.toBeNull();
    expect(expired).not.toHaveBeenCalled();

    second();
    expect(session.getAuth()).toBeNull();
    expect(expired.mock.calls).toEqual([['suspended']]);
  });

  it('그사이 새 토큰을 받았으면 옛 만료는 버린다', () => {
    const session = createSession();
    session.set(auth('a'));
    const release = session.holdExpiry();
    session.expire();

    session.set(auth('b'));
    release();

    expect(session.getAuth()?.accessToken).toBe('b');
  });
});
