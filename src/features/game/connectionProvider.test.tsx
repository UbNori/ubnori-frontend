import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '@/shared/ui';
import { ConnectionProvider } from './ConnectionProvider';
import { gameStore } from './gameStore';
import { fakeTransportFactory } from './testing/fakeTransport';

afterEach(() => {
  gameStore.getState().reset();
});

const match = {
  gameId: 'g1',
  mySeat: 0,
  opponent: {
    nickname: '새빛이',
    university: {
      id: 2,
      name: '새빛대학교',
      shortName: '새빛',
      primaryColor: '#1D4ED8',
      symbolUrl: null,
    },
    mascot: null,
  },
};

function fakeSession(initial: unknown) {
  let auth = initial;
  const listeners = new Set<() => void>();
  return {
    session: {
      getAuth: () => auth,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    },
    set(next: unknown) {
      auth = next;
      listeners.forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
}

function mount(session: ReturnType<typeof fakeSession>) {
  return render(
    <ToastProvider>
      <ConnectionProvider
        connectionOptions={{
          createTransport: fakeTransportFactory().create,
          getToken: async () => 'token',
          session: session.session,
        }}
      >
        <p>화면</p>
      </ConnectionProvider>
    </ToastProvider>,
  );
}

describe('ConnectionProvider: 로그아웃 정리', () => {
  it('연결을 쓰는 화면이 없어도 로그인이 풀리면 짝 알림과 판 상태를 비운다', () => {
    const session = fakeSession({ userId: 1 });
    mount(session);
    gameStore.getState().setMatchFound(match);
    gameStore.getState().joinGame('g1');

    act(() => session.set(null));

    expect(gameStore.getState().matchFound).toBeNull();
    expect(gameStore.getState().game).toBeNull();
  });

  it('로그인이 유지된 알림(토큰 갱신 등)에서는 비우지 않는다', () => {
    const session = fakeSession({ userId: 1 });
    mount(session);
    gameStore.getState().setMatchFound(match);

    act(() => session.set({ userId: 1, accessToken: 'new' }));

    expect(gameStore.getState().matchFound).toEqual(match);
  });

  it('언마운트하면 세션 구독을 푼다', () => {
    const session = fakeSession({ userId: 1 });
    const view = mount(session);
    const during = session.listenerCount();

    view.unmount();

    expect(during).toBeGreaterThan(0);
    expect(session.listenerCount()).toBe(0);
  });
});
