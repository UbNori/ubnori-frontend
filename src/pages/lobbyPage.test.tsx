import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useParams } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paths } from '@/app/paths';
import { AuthContext } from '@/features/auth/authContext';
import { ConnectionProvider } from '@/features/game/ConnectionProvider';
import { IDLE_CLOSE_MS } from '@/features/game/connection';
import { gameStore } from '@/features/game/gameStore';
import { fakeTransportFactory } from '@/features/game/testing/fakeTransport';
import { testSchoolEntry } from '@/features/ranking/testing';
import { ApiError, api, createQueryClient } from '@/shared/api';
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
type Reply = unknown | (() => unknown);
let server: {
  queue: unknown;
  room: unknown;
  join: unknown;
  schools: Reply;
  players: Reply;
  recent: Reply;
};
const pick = (reply: Reply) => (typeof reply === 'function' ? (reply as () => unknown)() : reply);
const schoolsBody = {
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames: 50,
  },
  ranking: [testSchoolEntry(1, 1), testSchoolEntry(2, 2)],
  me: testSchoolEntry(2, 2),
};
const playersBody = {
  ranking: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
  me: { rank: 5, mmr: 1032, games: 9 },
};
const recentBody = { items: [{ result: 'WIN' }, { result: 'LOSE' }], page: 0, size: 10 };
const down = () => {
  throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청이에요.');
};
const calls = (url: string) => vi.mocked(api.get).mock.calls.filter(([u]) => u === url).length;

function mockServer() {
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/api/rankings/universities') return pick(server.schools);
    if (url === '/api/rankings/users') return pick(server.players);
    if (url === '/api/games/me') return pick(server.recent);
    return url.includes('/rooms/mine') ? server.room : server.queue;
  });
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
    <QueryClientProvider client={createQueryClient()}>
      <AuthContext
        value={{
          status: 'ready',
          auth: {
            userId: 1,
            nickname: '윷꾼검사',
            accountStatus: 'ACTIVE',
            accessToken: 't',
            tokenType: 'Bearer',
            expiresIn: 1800,
          },
          role: null,
          restoreError: null,
        }}
      >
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
        </ToastProvider>
      </AuthContext>
    </QueryClientProvider>,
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
    schools: schoolsBody,
    players: playersBody,
    recent: recentBody,
  };
  mockServer();
});
afterEach(() => {
  // 화면을 내리면 연결은 1초 뒤에 닫히며 전역 gameStore를 '끊김'으로 바꾼다. 그 타이머가 다음 테스트 중에 터지면
  // 시작 버튼이 잠기므로, 여기서 바로 닫아 둔다.
  vi.useFakeTimers();
  cleanup();
  vi.advanceTimersByTime(IDLE_CLOSE_MS);
  vi.useRealTimers();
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

describe('LobbyPage 학교 순위·내 전적', () => {
  const card = () => screen.getByRole('region', { name: '내 카드' });
  const topRegion = () => screen.getByRole('region', { name: '이번 시즌 학교 순위' });

  it('시작 화면에 내 카드와 이번 시즌 학교 순위가 보인다', async () => {
    await mount();

    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(await screen.findByText('최근 2판 1승 1패')).toBeInTheDocument();
    expect(card()).toHaveTextContent('윷꾼검사');
    expect(await within(topRegion()).findAllByRole('listitem')).toHaveLength(2);
  });

  it('세 요청이 모두 실패해도 시작 버튼은 눌리고 구역마다 불러오지 못했다고 한다', async () => {
    server.schools = down;
    server.players = down;
    server.recent = down;
    await mount();

    expect(await screen.findByRole('button', { name: '학교 순위 다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '내 순위 다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '최근 전적 다시 시도' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '빠른 대전' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '친선전 방 만들기' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '입장' })).toBeEnabled();
  });

  it('최근 전적만 실패해도 나머지 구역에는 값이 보인다', async () => {
    server.recent = down;
    await mount();

    expect(await screen.findByRole('button', { name: '최근 전적 다시 시도' })).toBeInTheDocument();
    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(await within(topRegion()).findAllByRole('listitem')).toHaveLength(2);
  });

  it('빠른 대전 대기 화면에는 두 구역도 요청도 없다', async () => {
    server.queue = { status: 'WAITING', waitedSeconds: 0 };
    await mount();

    expect(
      await screen.findByRole('heading', { name: '상대를 찾는 중이에요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '내 카드' })).toBeNull();
    expect(screen.queryByRole('region', { name: '이번 시즌 학교 순위' })).toBeNull();
    expect(calls('/api/rankings/universities')).toBe(0);
    expect(calls('/api/rankings/users')).toBe(0);
    expect(calls('/api/games/me')).toBe(0);
  });

  it('랭킹으로 가는 링크는 전체 보기 하나뿐이다', async () => {
    await mount();

    await screen.findByRole('link', { name: '전체 보기' });
    expect(screen.getAllByRole('link', { name: /랭킹|전체 보기/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: '전체 보기' })).toHaveAttribute('href', '/ranking');
    expect(screen.queryByRole('link', { name: '랭킹 보기' })).toBeNull();
  });

  it('학교 순위는 카드와 순위 구역이 캐시를 나눠 한 번만 부른다', async () => {
    await mount();

    await screen.findByText('내 순위 5위 · MMR 1032');
    await within(topRegion()).findAllByRole('listitem');
    expect(calls('/api/rankings/universities')).toBe(1);
  });
});
