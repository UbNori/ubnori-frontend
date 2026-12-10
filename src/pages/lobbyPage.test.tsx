import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paths } from '@/app/paths';
import { ConnectionProvider } from '@/features/game/ConnectionProvider';
import { gameStore } from '@/features/game/gameStore';
import { fakeTransportFactory } from '@/features/game/testing/fakeTransport';
import { ApiError, api } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { LobbyPage } from './LobbyPage';

const opponent = {
  nickname: '새빛이',
  university: {
    id: 2,
    name: '새빛대학교',
    shortName: '새빛',
    primaryColor: '#1D4ED8',
    symbolUrl: null,
  },
  mascot: null,
};
const match = (gameId = 'g1') => ({ gameId, mySeat: 0, opponent });

function StateProbe() {
  return <p data-testid="nav-state">{JSON.stringify(useLocation().state)}</p>;
}

function GameStub() {
  return <p>게임 화면 {useParams().gameId}</p>;
}

const session = { getAuth: () => ({ userId: 1 }), subscribe: () => () => {} };
let transports: ReturnType<typeof fakeTransportFactory>;
let server: {
  queue: unknown;
  room: unknown;
  join: unknown;
};

function mockServer() {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) =>
    url.includes('/rooms/mine') ? server.room : server.queue,
  );
  vi.spyOn(api, 'post').mockImplementation(async (url: string) => {
    if (url === '/api/matches/queue') return { status: 'WAITING', waitedSeconds: 0 };
    if (url === '/api/rooms') return { status: 'OPEN', code: 'K7M2QX', expiresInSeconds: 600 };
    return server.join;
  });
  vi.spyOn(api, 'delete').mockResolvedValue({ status: 'NONE', waitedSeconds: 0 });
}

async function mount(
  entry: Parameters<typeof MemoryRouter>[0]['initialEntries'] = [paths.lobby],
  { connect = true } = {},
) {
  render(
    <ToastProvider>
      <ConnectionProvider
        connectionOptions={{
          createTransport: transports.create,
          getToken: async () => 'token',
          session,
        }}
      >
        <MemoryRouter initialEntries={entry}>
          <Routes>
            <Route
              path={paths.lobby}
              element={
                <>
                  <LobbyPage />
                  <StateProbe />
                </>
              }
            />
            <Route path="/game/:gameId" element={<GameStub />} />
          </Routes>
        </MemoryRouter>
      </ConnectionProvider>
    </ToastProvider>,
  );
  await act(async () => {});
  if (connect) {
    act(() => transports.instances[0]?.connected());
    await act(async () => {});
  }
}

beforeEach(() => {
  transports = fakeTransportFactory();
  server = {
    queue: { status: 'NONE', waitedSeconds: 0 },
    room: { status: 'NONE' },
    join: { status: 'MATCHED', match: match('g7') },
  };
  mockServer();
});
afterEach(() => {
  vi.restoreAllMocks();
  gameStore.getState().reset();
});

describe('LobbyPage', () => {
  it('머리와 시작 화면이 보인다', async () => {
    await mount();

    expect(screen.getByRole('heading', { level: 1, name: '로비' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '빠른 대전' })).toBeEnabled();
  });

  it('빠른 대전: 줄에 서면 대기 화면, 취소하면 시작 화면', async () => {
    await mount();

    await userEvent.click(screen.getByRole('button', { name: '빠른 대전' }));
    expect(
      await screen.findByRole('heading', { name: '상대를 찾는 중이에요' }),
    ).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/api/matches/queue');

    await userEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(await screen.findByRole('button', { name: '빠른 대전' })).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith('/api/matches/queue');
  });

  it('줄을 서기 전에 짝 알림 구독이 먼저 끝나 있다', async () => {
    await mount();

    expect(transports.instances[0]?.subscriptions).toContain('/user/queue/match');
  });

  it('빠른 대전: 짝 알림이 오면 판으로 이동하고 짝 정보는 남아 있다', async () => {
    await mount();
    await userEvent.click(screen.getByRole('button', { name: '빠른 대전' }));
    await screen.findByRole('heading', { name: '상대를 찾는 중이에요' });

    act(() =>
      transports.instances[0]?.deliver('/user/queue/match', {
        type: 'MATCH_FOUND',
        gameId: 'g5',
        mySeat: 1,
        firstSeat: 0,
        mode: 'FRIENDLY',
        opponent,
      }),
    );

    expect(await screen.findByText('게임 화면 g5')).toBeInTheDocument();
    expect(gameStore.getState().matchFound?.gameId).toBe('g5');
  });

  it('친선전: 방을 만들면 코드가 보이고, 닫으면 시작 화면', async () => {
    await mount();

    await userEvent.click(screen.getByRole('button', { name: '친선전 방 만들기' }));
    expect(await screen.findByText('K7M2QX')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '방 닫기' }));
    expect(await screen.findByRole('button', { name: '친선전 방 만들기' })).toBeInTheDocument();
    expect(api.delete).toHaveBeenCalledWith('/api/rooms/mine');
  });

  it('취소가 실패하면 대기 화면에 머물고 이유를 보인다', async () => {
    await mount();
    await userEvent.click(screen.getByRole('button', { name: '빠른 대전' }));
    await screen.findByRole('heading', { name: '상대를 찾는 중이에요' });
    vi.spyOn(api, 'delete').mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', '네트워크가 불안정해요.'),
    );

    await userEvent.click(screen.getByRole('button', { name: '취소' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('네트워크가 불안정해요.');
    expect(screen.getByRole('heading', { name: '상대를 찾는 중이에요' })).toBeInTheDocument();
  });

  it('방 닫기가 실패해도 방 대기 화면에 머물고 이유를 보인다', async () => {
    await mount();
    await userEvent.click(screen.getByRole('button', { name: '친선전 방 만들기' }));
    await screen.findByText('K7M2QX');
    vi.spyOn(api, 'delete').mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', '네트워크가 불안정해요.'),
    );

    await userEvent.click(screen.getByRole('button', { name: '방 닫기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('네트워크가 불안정해요.');
    expect(screen.getByText('K7M2QX')).toBeInTheDocument();
  });

  it('친선전: 코드로 입장하면 판으로 이동한다', async () => {
    await mount();

    await userEvent.type(screen.getByLabelText('초대 코드'), 'k7m 2qx');
    await userEvent.click(screen.getByRole('button', { name: '입장' }));

    expect(await screen.findByText('게임 화면 g7')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith('/api/rooms/K7M2QX/join');
    expect(gameStore.getState().matchFound?.gameId).toBe('g7');
  });

  it('없는 코드면 서버 문구를 보이고 로비에 머문다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      Object.assign(new Error('x'), {
        status: 404,
        code: 'ROOM_NOT_FOUND',
        message: '없는 코드이거나 이미 닫힌 방이에요.',
      }),
    );
    await mount();

    await userEvent.type(screen.getByLabelText('초대 코드'), 'K7M2QX');
    await userEvent.click(screen.getByRole('button', { name: '입장' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '로비' })).toBeInTheDocument();
  });

  it('진행 중인 판이 있으면 카드로 알리고, 누르면 그 판으로 간다', async () => {
    server.queue = { status: 'MATCHED', waitedSeconds: 0, match: match('g9') };
    await mount();

    expect(await screen.findByText('진행 중인 판이 있어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '빠른 대전' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: '진행 중인 판으로' }));
    expect(await screen.findByText('게임 화면 g9')).toBeInTheDocument();
  });

  it('새로고침하면 기다리던 방을 되찾아 코드를 보인다', async () => {
    server.room = { status: 'OPEN', code: 'ABCDEF', expiresInSeconds: 300 };
    await mount();

    expect(await screen.findByText('ABCDEF')).toBeInTheDocument();
  });

  describe('다시 하기로 들어왔을 때', () => {
    const rematch = [{ pathname: paths.lobby, state: { rematch: true } }];
    const queuePosts = () =>
      vi.mocked(api.post).mock.calls.filter(([url]) => url === '/api/matches/queue');

    it('연결되면 줄을 한 번 서서 대기 화면이 되고, 다시 하기 표시는 지워진다', async () => {
      await mount(rematch);

      expect(
        await screen.findByRole('heading', { name: '상대를 찾는 중이에요' }),
      ).toBeInTheDocument();
      expect(queuePosts()).toHaveLength(1);
      expect(screen.getByTestId('nav-state')).toHaveTextContent('null');
    });

    it('연결되기 전에는 기다렸다가, 연결되면 그때 시작한다', async () => {
      await mount(rematch, { connect: false });
      expect(queuePosts()).toHaveLength(0);
      expect(screen.queryByRole('heading', { name: '상대를 찾는 중이에요' })).toBeNull();

      await act(async () => transports.instances[0]?.connected());

      expect(
        await screen.findByRole('heading', { name: '상대를 찾는 중이에요' }),
      ).toBeInTheDocument();
      expect(queuePosts()).toHaveLength(1);
    });

    it('진행 중인 판이 있으면 시작하지 않고 카드로 알리며, 표시는 지워진다', async () => {
      server.queue = { status: 'MATCHED', waitedSeconds: 0, match: match('g9') };

      await mount(rematch);

      expect(await screen.findByRole('button', { name: /진행 중인 판/ })).toBeInTheDocument();
      expect(queuePosts()).toHaveLength(0);
      expect(screen.getByTestId('nav-state')).toHaveTextContent('null');
    });

    it('서버 확인이 아직 끝나지 않았으면 연결돼 있어도 기다리고, 진행 중인 판이 나오면 시작하지 않는다', async () => {
      let release: () => void = () => {};
      vi.mocked(api.get).mockImplementation(async (url: string) => {
        if (url.includes('/rooms/mine')) return server.room;
        await new Promise<void>((resolve) => (release = resolve));
        return server.queue;
      });
      server.queue = { status: 'MATCHED', waitedSeconds: 0, match: match('g9') };

      await mount(rematch);
      expect(queuePosts()).toHaveLength(0);
      expect(screen.getByTestId('nav-state')).toHaveTextContent('rematch');

      await act(async () => release());

      expect(await screen.findByRole('button', { name: /진행 중인 판/ })).toBeInTheDocument();
      expect(queuePosts()).toHaveLength(0);
    });

    it('다시 하기 표시가 없으면 저절로 시작하지 않는다', async () => {
      await mount();

      expect(screen.getByRole('button', { name: '빠른 대전' })).toBeEnabled();
      expect(queuePosts()).toHaveLength(0);
    });

    it('줄 서기 응답이 곧바로 짝이면 판으로 이동한다', async () => {
      vi.mocked(api.post).mockResolvedValue({ status: 'MATCHED', match: match('g5') });

      await mount(rematch);

      expect(await screen.findByText('게임 화면 g5')).toBeInTheDocument();
    });
  });
});
