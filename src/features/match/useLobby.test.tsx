import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paths } from '@/app/paths';
import { ApiError } from '@/shared/api';
import { gameStore } from '../game/gameStore';
import { useRealtime } from '../game/hooks';
import type { MatchInfo } from '../game/protocol';
import {
  closeRoom,
  createRoom,
  getMyRoom,
  getQueue,
  joinQueue,
  joinRoom,
  leaveQueue,
  type QueueStatus,
  type RoomStatus,
} from './matchApi';
import { POLL_MS, useLobby } from './useLobby';

const navigate = vi.fn();
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useNavigate: () => navigate,
}));
vi.mock('../game/hooks', () => ({ useRealtime: vi.fn() }));
vi.mock('./matchApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./matchApi')>()),
  joinQueue: vi.fn(),
  leaveQueue: vi.fn(),
  getQueue: vi.fn(),
  createRoom: vi.fn(),
  joinRoom: vi.fn(),
  getMyRoom: vi.fn(),
  closeRoom: vi.fn(),
}));

const match = (gameId = 'g1'): MatchInfo => ({
  gameId,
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
});
const queue = (
  status: QueueStatus['status'],
  waitedSeconds = 0,
  m: MatchInfo | null = null,
): QueueStatus => ({
  status,
  waitedSeconds,
  match: m,
});
const room = (
  status: RoomStatus['status'],
  code: string | null = null,
  expiresInSeconds: number | null = null,
  m: MatchInfo | null = null,
): RoomStatus => ({ status, code, expiresInSeconds, match: m });

const connect = () => act(() => gameStore.getState().setConnection('connected'));
const disconnect = () => act(() => gameStore.getState().setConnection('reconnecting'));
const settle = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

function setup(options: { strict?: boolean } = {}) {
  const view = renderHook(() => useLobby(), options.strict ? { wrapper: StrictMode } : undefined);
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  navigate.mockReset();
  vi.mocked(useRealtime).mockReset();
  vi.mocked(getQueue).mockResolvedValue(queue('NONE'));
  vi.mocked(getMyRoom).mockResolvedValue(room('NONE'));
  vi.mocked(joinQueue).mockResolvedValue(queue('WAITING'));
  vi.mocked(leaveQueue).mockResolvedValue(queue('NONE'));
  vi.mocked(createRoom).mockResolvedValue(room('OPEN', 'K7M2QX', 600));
  vi.mocked(joinRoom).mockResolvedValue(room('MATCHED', null, null, match()));
  vi.mocked(closeRoom).mockResolvedValue(room('NONE'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  gameStore.getState().reset();
});

describe('useLobby: 들어올 때', () => {
  it('개발 모드의 이중 마운트에서 중단된 첫 확인은 checked를 켜지 않는다', async () => {
    let finish: (value: QueueStatus) => void = () => {};
    vi.mocked(getQueue)
      .mockResolvedValueOnce(queue('NONE'))
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));

    const { result } = setup({ strict: true });
    await settle();
    expect(result.current.checked).toBe(false);

    await act(async () => finish(queue('NONE')));

    expect(result.current.checked).toBe(true);
  });

  it('처음 서버 확인이 끝나면 checked가 켜진다(확인이 실패해도)', async () => {
    const first = setup();
    expect(first.result.current.checked).toBe(false);
    await settle();
    expect(first.result.current.checked).toBe(true);
    first.unmount();

    vi.mocked(getQueue).mockRejectedValue(new Error('network'));
    vi.mocked(getMyRoom).mockRejectedValue(new Error('network'));
    const failed = setup();
    expect(failed.result.current.checked).toBe(false);
    await settle();
    expect(failed.result.current.checked).toBe(true);
  });

  it('연결을 요청하고, 남아 있던 이전 짝 알림은 비운다', async () => {
    gameStore.getState().setMatchFound(match('옛 판'));

    setup();
    await settle();

    expect(useRealtime).toHaveBeenCalled();
    expect(gameStore.getState().matchFound).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('진행 중인 판이 있으면 알리기만 하고 자동으로 이동하지 않으며 시작은 막힌다', async () => {
    vi.mocked(getQueue).mockResolvedValue(queue('MATCHED', 0, match('진행')));
    const { result } = setup();
    connect();
    await settle();

    expect(result.current.ongoing?.gameId).toBe('진행');
    expect(navigate).not.toHaveBeenCalled();

    act(() => result.current.startQuick());
    await settle();
    expect(joinQueue).not.toHaveBeenCalled();

    act(() => result.current.resume());
    expect(navigate).toHaveBeenCalledWith(paths.game('진행'));
  });

  it('진행 중인 판을 방 쪽 확인에서 알아도 같다', async () => {
    vi.mocked(getMyRoom).mockResolvedValue(room('MATCHED', null, null, match('방판')));
    const { result } = setup();
    await settle();

    expect(result.current.ongoing?.gameId).toBe('방판');
  });

  it('새로고침하면 기다리던 줄과 방을 되찾는다', async () => {
    vi.mocked(getQueue).mockResolvedValue(queue('WAITING', 20));
    const first = setup();
    await settle();
    expect(first.result.current.phase).toEqual({ kind: 'queue', startedAt: 1_000_000 - 20_000 });
    first.unmount();

    vi.mocked(getQueue).mockResolvedValue(queue('NONE'));
    vi.mocked(getMyRoom).mockResolvedValue(room('OPEN', 'K7M2QX', 300));
    const second = setup();
    await settle();
    expect(second.result.current.phase).toEqual({
      kind: 'room',
      code: 'K7M2QX',
      expiresAt: 1_000_000 + 300_000,
    });
  });

  it('확인이 실패하면(네트워크 등) 조용히 시작 화면이다', async () => {
    vi.mocked(getQueue).mockRejectedValue(new Error('x'));
    vi.mocked(getMyRoom).mockRejectedValue(new Error('x'));
    const { result } = setup();
    await settle();

    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(result.current.error).toBeNull();
  });
});

describe('useLobby: 빠른 대전', () => {
  it('연결 전에는 시작·만들기·입장이 요청을 보내지 않는다', async () => {
    const { result } = setup();
    await settle();

    act(() => result.current.startQuick());
    act(() => result.current.createRoom());
    act(() => result.current.joinRoom('K7M2QX'));
    await settle();

    expect(joinQueue).not.toHaveBeenCalled();
    expect(createRoom).not.toHaveBeenCalled();
    expect(joinRoom).not.toHaveBeenCalled();
    expect(result.current.connected).toBe(false);
  });

  it('연결되면 줄에 서고 기다리는 화면이 된다', async () => {
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.startQuick());
    await settle();

    expect(joinQueue).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toEqual({ kind: 'queue', startedAt: 1_000_000 });
    expect(result.current.busy).toBeNull();
  });

  it('같은 틱에 두 번 눌러도 요청은 하나이고, 끝나면 다시 눌린다', async () => {
    let finish: (value: QueueStatus) => void = () => {};
    vi.mocked(joinQueue).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = setup();
    connect();
    await settle();

    act(() => {
      result.current.startQuick();
      result.current.startQuick();
    });
    expect(result.current.busy).toBe('quick');
    await act(async () => finish(queue('WAITING')));

    expect(joinQueue).toHaveBeenCalledTimes(1);
    expect(result.current.busy).toBeNull();
  });

  it('줄에 서다 실패하면 서버 문구를 보이고 시작 화면에 머문다', async () => {
    vi.mocked(joinQueue).mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', '서버가 바빠요.'));
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.startQuick());
    await settle();

    expect(result.current.error).toBe('서버가 바빠요.');
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('이미 진행 중인 판이 있다는 409면 확인을 다시 해 진행 중 판을 띄운다', async () => {
    vi.mocked(joinQueue).mockRejectedValue(
      new ApiError(409, 'MATCH_ALREADY_IN_GAME', '이미 진행 중인 판이 있어요.'),
    );
    const { result } = setup();
    connect();
    await settle();
    vi.mocked(getQueue).mockResolvedValue(queue('MATCHED', 0, match('진행')));

    act(() => result.current.startQuick());
    await settle();

    expect(result.current.ongoing?.gameId).toBe('진행');
  });

  it('줄 서자마자 짝이 맞으면 짝 정보를 두고 판으로 이동한다', async () => {
    vi.mocked(joinQueue).mockResolvedValue(queue('MATCHED', 0, match('g9')));
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.startQuick());
    await settle();

    expect(gameStore.getState().matchFound?.gameId).toBe('g9');
    expect(navigate).toHaveBeenCalledWith(paths.game('g9'));
  });

  it('기다리는 중 짝 알림이 오면 판으로 이동하고 알림은 남겨 둔다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();

    act(() => gameStore.getState().setMatchFound(match('g2')));

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(paths.game('g2'));
    expect(gameStore.getState().matchFound?.gameId).toBe('g2');
  });

  it('요청 응답과 알림이 둘 다 와도 한 번만 이동한다', async () => {
    let finish: (value: QueueStatus) => void = () => {};
    vi.mocked(joinQueue).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());

    act(() => gameStore.getState().setMatchFound(match('g3')));
    await act(async () => finish(queue('MATCHED', 0, match('g3'))));

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('알림을 놓쳐도 3초 확인이 짝을 보면 판으로 이동한다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();
    vi.mocked(getQueue).mockResolvedValue(queue('MATCHED', 0, match('g4')));

    await settle(POLL_MS);

    expect(navigate).toHaveBeenCalledWith(paths.game('g4'));
  });

  it('로비에 있는 동안 아무것도 하지 않으면 주기적 확인도 없다', async () => {
    setup();
    connect();
    await settle();
    vi.mocked(getQueue).mockClear();

    await settle(POLL_MS * 3);

    expect(getQueue).not.toHaveBeenCalled();
  });
});

describe('useLobby: 취소', () => {
  async function queued() {
    const view = setup();
    connect();
    await settle();
    act(() => view.result.current.startQuick());
    await settle();
    return view;
  }

  it('줄에서 나오고 시작 화면으로 돌아간다', async () => {
    const { result } = await queued();

    act(() => result.current.cancel());
    await settle();

    expect(leaveQueue).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(result.current.error).toBeNull();
  });

  it('취소 응답이 MATCHED면 취소가 늦은 것이라 판으로 이동한다', async () => {
    const { result } = await queued();
    vi.mocked(leaveQueue).mockResolvedValue(queue('MATCHED', 0, match('late')));

    act(() => result.current.cancel());
    await settle();

    expect(navigate).toHaveBeenCalledWith(paths.game('late'));
    expect(result.current.error).toBeNull();
  });

  it('취소하는 동안에는 다시 시작하거나 또 취소할 수 없다', async () => {
    const { result } = await queued();
    let finish: (value: QueueStatus) => void = () => {};
    vi.mocked(leaveQueue).mockReturnValue(new Promise((resolve) => (finish = resolve)));

    act(() => {
      result.current.cancel();
      result.current.cancel();
      result.current.startQuick();
    });
    expect(result.current.busy).toBe('cancel');
    await act(async () => finish(queue('NONE')));

    expect(leaveQueue).toHaveBeenCalledTimes(1);
    expect(joinQueue).toHaveBeenCalledTimes(1);
  });

  it('취소 요청이 실패하면 기다리는 화면에 머물고 이유를 보인다', async () => {
    const { result } = await queued();
    vi.mocked(leaveQueue).mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', '네트워크가 불안정해요.'),
    );

    act(() => result.current.cancel());
    await settle();

    expect(result.current.phase.kind).toBe('queue');
    expect(result.current.error).toBe('네트워크가 불안정해요.');
  });
});

describe('useLobby: 연결이 끊겼다 돌아올 때', () => {
  it('기다리던 줄은 다시 선다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();
    expect(joinQueue).toHaveBeenCalledTimes(1);

    disconnect();
    await settle();
    expect(joinQueue).toHaveBeenCalledTimes(1);
    connect();
    await settle();

    expect(joinQueue).toHaveBeenCalledTimes(2);
    expect(result.current.phase.kind).toBe('queue');
  });

  it('서버가 줄을 잃었다(NONE)고 하면 연결돼 있을 때 다시 선다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();
    vi.mocked(getQueue).mockResolvedValue(queue('NONE'));

    await settle(POLL_MS);

    expect(joinQueue).toHaveBeenCalledTimes(2);
  });

  it('연결이 없는 동안 줄이 NONE이어도 다시 서지 않는다(돌아오면 서기)', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();
    disconnect();
    vi.mocked(getQueue).mockResolvedValue(queue('NONE'));

    await settle(POLL_MS);

    expect(joinQueue).toHaveBeenCalledTimes(1);
  });

  it('방은 재연결해도 다시 만들지 않는다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();

    disconnect();
    connect();
    await settle();

    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(joinQueue).not.toHaveBeenCalled();
  });
});

describe('useLobby: 친선전', () => {
  it('방을 만들면 코드와 만료 시각이 담긴 대기 상태가 된다', async () => {
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.createRoom());
    await settle();

    expect(result.current.phase).toEqual({
      kind: 'room',
      code: 'K7M2QX',
      expiresAt: 1_000_000 + 600_000,
    });
  });

  it('방장은 손님 입장 알림을 놓쳐도 3초 확인으로 판에 간다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    vi.mocked(getMyRoom).mockResolvedValue(room('MATCHED', null, null, match('hosted')));

    await settle(POLL_MS);

    expect(navigate).toHaveBeenCalledWith(paths.game('hosted'));
  });

  it('확인에서 방이 사라졌으면(NONE) 시작 화면과 닫혔다는 안내', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    vi.mocked(getMyRoom).mockResolvedValue(room('NONE'));

    await settle(POLL_MS);

    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(result.current.error).toBe('방이 닫혔어요. 다시 만들어 주세요.');
  });

  it('코드 없는 OPEN(판을 만드는 중)이면 방 대기를 유지한다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    vi.mocked(getMyRoom).mockResolvedValue(room('OPEN'));

    await settle(POLL_MS);

    expect(result.current.phase.kind).toBe('room');
    expect(result.current.error).toBeNull();
  });

  it('방 닫기 응답이 MATCHED면 판으로 이동한다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    vi.mocked(closeRoom).mockResolvedValue(room('MATCHED', null, null, match('late')));

    act(() => result.current.cancel());
    await settle();

    expect(navigate).toHaveBeenCalledWith(paths.game('late'));
  });

  it('방 닫기는 시작 화면으로 돌아간다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();

    act(() => result.current.cancel());
    await settle();

    expect(closeRoom).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('입장: 소문자·공백 코드를 정리해 보내고 곧바로 판으로 이동한다', async () => {
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.joinRoom(' k7m 2qx '));
    await settle();

    expect(joinRoom).toHaveBeenCalledWith('K7M2QX');
    expect(navigate).toHaveBeenCalledWith(paths.game('g1'));
    expect(gameStore.getState().matchFound?.gameId).toBe('g1');
  });

  it.each(['', 'K7M2Q', 'K7M2QXA', 'K7M2QI', '0O1L23'])(
    '입장: 모양이 틀린 코드 %j는 요청 없이 안내한다',
    async (code) => {
      const { result } = setup();
      connect();
      await settle();

      act(() => result.current.joinRoom(code));
      await settle();

      expect(joinRoom).not.toHaveBeenCalled();
      expect(result.current.error).toBe('초대 코드는 영문·숫자 6자리예요.');
    },
  );

  it('입장: 서버의 404 문구를 보인다', async () => {
    vi.mocked(joinRoom).mockRejectedValue(
      new ApiError(404, 'ROOM_NOT_FOUND', '없는 코드이거나 이미 닫힌 방이에요.'),
    );
    const { result } = setup();
    connect();
    await settle();

    act(() => result.current.joinRoom('K7M2QX'));
    await settle();

    expect(result.current.error).toBe('없는 코드이거나 이미 닫힌 방이에요.');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('입장 연타는 요청 하나', async () => {
    let finish: (value: RoomStatus) => void = () => {};
    vi.mocked(joinRoom).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const { result } = setup();
    connect();
    await settle();

    act(() => {
      result.current.joinRoom('K7M2QX');
      result.current.joinRoom('K7M2QX');
    });
    await act(async () => finish(room('MATCHED', null, null, match())));

    expect(joinRoom).toHaveBeenCalledTimes(1);
  });
});

describe('useLobby: 취소·이탈과 겹치는 배경 요청', () => {
  async function queued() {
    const view = setup();
    connect();
    await settle();
    act(() => view.result.current.startQuick());
    await settle();
    return view;
  }
  const deferred = <T,>() => {
    let resolve: (value: T) => void = () => {};
    const promise = new Promise<T>((done) => (resolve = done));
    return { promise, resolve };
  };

  it('취소하는 동안에는 3초 확인이 서버를 묻지도, 다시 서지도 않는다', async () => {
    const { result } = await queued();
    const leaving = deferred<QueueStatus>();
    vi.mocked(leaveQueue).mockReturnValue(leaving.promise);
    vi.mocked(getQueue).mockClear();

    act(() => result.current.cancel());
    await settle(POLL_MS);

    expect(getQueue).not.toHaveBeenCalled();
    expect(joinQueue).toHaveBeenCalledTimes(1);
    await act(async () => leaving.resolve(queue('NONE')));
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('3초 확인이 서 있던 줄을 다시 서는 중에 취소가 끝나면, 늦게 온 응답으로 대기 화면이 되살아나지 않고 줄에서 다시 나온다', async () => {
    const { result } = await queued();
    const standing = deferred<QueueStatus>();
    vi.mocked(joinQueue).mockReturnValue(standing.promise);

    await settle(POLL_MS); // 확인이 NONE을 보고 다시 서는 요청을 보냈다(응답 전).
    expect(joinQueue).toHaveBeenCalledTimes(2);
    act(() => result.current.cancel());
    await settle();
    expect(result.current.phase).toEqual({ kind: 'idle' });
    vi.mocked(leaveQueue).mockClear();

    await act(async () => standing.resolve(queue('WAITING', 0)));

    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(leaveQueue).toHaveBeenCalledTimes(1);
  });

  it('방을 닫는 동안 3초 확인이 방 없음을 봐도, 직접 닫은 사람에게 닫혔다는 오류를 보이지 않는다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    const closing = deferred<RoomStatus>();
    vi.mocked(closeRoom).mockReturnValue(closing.promise);
    vi.mocked(getMyRoom).mockResolvedValue(room('NONE'));

    act(() => result.current.cancel());
    await settle(POLL_MS);
    await act(async () => closing.resolve(room('NONE')));

    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(result.current.error).toBeNull();
  });

  it('3초 확인의 응답을 기다리는 사이 취소가 끝나면(화면 반영 전이어도), 줄 서기 요청 자체를 보내지 않는다', async () => {
    const { result } = await queued();
    const asking = deferred<QueueStatus>();
    const leaving = deferred<QueueStatus>();
    vi.mocked(getQueue).mockReturnValue(asking.promise);
    vi.mocked(leaveQueue).mockReturnValue(leaving.promise);

    await settle(POLL_MS); // 확인이 응답을 기다리는 중
    act(() => result.current.cancel());
    // 한 번의 반영 안에서: 취소가 끝나 상태가 바뀐 뒤, 아직 화면에 반영되기 전에 확인 응답이 온다.
    await act(async () => {
      leaving.resolve(queue('NONE'));
      for (let hop = 0; hop < 10; hop += 1) {
        await Promise.resolve();
      }
      asking.resolve(queue('NONE'));
    });

    expect(joinQueue).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toEqual({ kind: 'idle' });
  });

  it('3초 확인의 응답을 기다리는 사이 취소가 시작되면, 응답이 NONE이어도 다시 서지 않는다', async () => {
    const { result } = await queued();
    const asking = deferred<QueueStatus>();
    const leaving = deferred<QueueStatus>();
    vi.mocked(getQueue).mockReturnValue(asking.promise);
    vi.mocked(leaveQueue).mockReturnValue(leaving.promise);

    await settle(POLL_MS);
    act(() => result.current.cancel());
    await act(async () => asking.resolve(queue('NONE')));

    expect(joinQueue).toHaveBeenCalledTimes(1);
    await act(async () => leaving.resolve(queue('NONE')));
  });

  it('3초 확인의 응답을 기다리는 사이 방 닫기가 시작되면, 방 없음 응답에도 닫혔다는 오류를 보이지 않는다', async () => {
    const { result } = setup();
    connect();
    await settle();
    act(() => result.current.createRoom());
    await settle();
    const asking = deferred<RoomStatus>();
    const closing = deferred<RoomStatus>();
    vi.mocked(getMyRoom).mockReturnValue(asking.promise);
    vi.mocked(closeRoom).mockReturnValue(closing.promise);

    await settle(POLL_MS);
    act(() => result.current.cancel());
    await act(async () => asking.resolve(room('NONE')));
    await act(async () => closing.resolve(room('NONE')));

    expect(result.current.phase).toEqual({ kind: 'idle' });
    expect(result.current.error).toBeNull();
  });

  it('취소하는 중에 연결이 끊겼다 돌아와도 다시 서지 않는다', async () => {
    const { result } = await queued();
    const leaving = deferred<QueueStatus>();
    vi.mocked(leaveQueue).mockReturnValue(leaving.promise);

    act(() => result.current.cancel());
    disconnect();
    connect();
    await settle();

    expect(joinQueue).toHaveBeenCalledTimes(1);
    await act(async () => leaving.resolve(queue('NONE')));
  });

  it('줄 서기 응답이 오기 전에 로비를 떠나면, 늦게 온 대기 응답에 줄에서 나온다', async () => {
    const { result, unmount } = setup();
    connect();
    await settle();
    const standing = deferred<QueueStatus>();
    vi.mocked(joinQueue).mockReturnValue(standing.promise);
    act(() => result.current.startQuick());
    await settle();

    unmount();
    expect(leaveQueue).not.toHaveBeenCalled();
    await act(async () => standing.resolve(queue('WAITING', 0)));

    expect(leaveQueue).toHaveBeenCalledTimes(1);
  });

  it('떠난 뒤 온 응답이 이미 지어진 판(MATCHED)이면 줄에서 나오지도, 이동하지도 않는다', async () => {
    const { result, unmount } = setup();
    connect();
    await settle();
    const standing = deferred<QueueStatus>();
    vi.mocked(joinQueue).mockReturnValue(standing.promise);
    act(() => result.current.startQuick());
    await settle();

    unmount();
    await act(async () => standing.resolve(queue('MATCHED', 0, match('late'))));

    expect(leaveQueue).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('useLobby: 떠날 때', () => {
  it('줄을 서 기다리다 떠나면 줄에서 나온다', async () => {
    const { result, unmount } = setup();
    connect();
    await settle();
    act(() => result.current.startQuick());
    await settle();

    unmount();

    expect(leaveQueue).toHaveBeenCalledTimes(1);
  });

  it('판으로 이동한 뒤나 시작 화면·방 대기에서 떠날 때는 줄에서 나오지 않는다', async () => {
    const moved = setup();
    connect();
    await settle();
    vi.mocked(joinQueue).mockResolvedValue(queue('MATCHED', 0, match('g5')));
    act(() => moved.result.current.startQuick());
    await settle();
    moved.unmount();

    const idle = setup();
    idle.unmount();

    const hosting = setup();
    await settle();
    act(() => hosting.result.current.createRoom());
    await settle();
    hosting.unmount();

    expect(leaveQueue).not.toHaveBeenCalled();
  });

  it('개발 모드의 이중 마운트(StrictMode)로는 줄에서 나오지 않는다', async () => {
    setup({ strict: true });
    connect();
    await settle();

    expect(leaveQueue).not.toHaveBeenCalled();
  });
});
