import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/shared/ui';
import { ConnectionProvider } from './ConnectionProvider';
import { IDLE_CLOSE_MS } from './connection';
import { gameStore } from './gameStore';
import { useGame, useRealtime } from './hooks';
import { fakeTransportFactory } from './testing/fakeTransport';

function Lobby() {
  useRealtime();
  return <p>로비</p>;
}

function Game({ id }: { id: string }) {
  useGame(id);
  return <p>판 {id}</p>;
}

function mount(ui: React.ReactNode, { strict = false } = {}) {
  const factory = fakeTransportFactory();
  const tree = (
    <ToastProvider>
      <ConnectionProvider
        connectionOptions={{
          createTransport: factory.create,
          getToken: async () => 'token',
          session: { getAuth: () => ({}), subscribe: () => () => {} },
        }}
      >
        {ui}
      </ConnectionProvider>
    </ToastProvider>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { ...view, instances: factory.instances };
}

const settle = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  gameStore.getState().reset();
  vi.useRealTimers();
});

describe('실시간 연결 훅', () => {
  it('useRealtime을 쓰는 화면이 보이면 연결하고, 사라지면 잠시 뒤 닫는다', async () => {
    const { instances, unmount } = mount(<Lobby />);
    await settle();
    expect(instances).toHaveLength(1);
    act(() => instances[0].connected());
    expect(gameStore.getState().connection).toBe('connected');

    unmount();
    await settle(IDLE_CLOSE_MS);

    expect(instances[0].closed).toBe(true);
    expect(gameStore.getState().connection).toBe('idle');
  });

  it('useGame은 판 토픽을 구독하고 sync한다', async () => {
    const { instances } = mount(<Game id="3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b" />);
    await settle();

    act(() => instances[0].connected());

    expect(instances[0].subscriptions).toContain(
      '/topic/games/3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
    );
    expect(instances[0].published).toEqual([
      { destination: '/app/games/3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b/sync', body: undefined },
    ]);
    expect(gameStore.getState().game?.gameId).toBe('3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b');
  });

  it('useGame을 쓰는 화면이 사라지면 판을 비우고 구독을 푼다', async () => {
    const { instances, unmount } = mount(<Game id="3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b" />);
    await settle();
    act(() => instances[0].connected());

    unmount();

    expect(instances[0].unsubscribed).toContain(
      '/topic/games/3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
    );
    expect(gameStore.getState().game).toBeNull();
  });

  it('개발 모드(StrictMode)처럼 두 번 마운트돼도 연결은 하나다', async () => {
    const { instances } = mount(<Game id="3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b" />, {
      strict: true,
    });
    await settle(IDLE_CLOSE_MS * 2);
    act(() => instances[0].connected());

    expect(instances).toHaveLength(1);
    expect(instances[0].closed).toBe(false);
    expect(
      instances[0].subscriptions.filter(
        (d) => d === '/topic/games/3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
      ),
    ).toHaveLength(1);
  });

  it('서버의 오류 알림이 화면에 토스트로 보인다', async () => {
    const { instances } = mount(<Game id="3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b" />);
    await settle();
    act(() => instances[0].connected());

    act(() =>
      instances[0].deliver('/user/queue/errors', {
        type: 'ERROR',
        gameId: '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b',
        action: 'MOVE',
        error: { code: 'NOT_YOUR_TURN', message: '내 차례가 아닙니다.' },
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent('내 차례가 아닙니다.');
  });
});
