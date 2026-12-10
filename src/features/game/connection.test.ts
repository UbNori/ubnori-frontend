import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AWAIT_TIMEOUT_MS,
  createGameConnection,
  IDLE_CLOSE_MS,
  RECONNECT_BASE_MS,
  RECONNECT_MAX_MS,
  SYNC_MAX_TRIES,
  SYNC_RETRY_MS,
  type GameConnection,
} from './connection';
import { createGameStore } from './gameStore';
import type { ActionMessage, SnapshotMessage } from './protocol';
import { fakeTransportFactory, type FakeTransport } from './testing/fakeTransport';

const NOW = 1_700_000_000_000;
const GAME = '3f2b8c1e-5d4a-4e6f-9a7b-1c2d3e4f5a6b';
const TOPIC = `/topic/games/${GAME}`;
const SYNC = `/app/games/${GAME}/sync`;
const USER_QUEUES = ['/user/queue/match', '/user/queue/errors', '/user/queue/snapshot'];

const pieces = () => [0, 1, 2, 3].map((id) => ({ id, state: 'WAITING' as const, node: null }));

function snapshot(overrides: Partial<SnapshotMessage> = {}): SnapshotMessage {
  return {
    type: 'SNAPSHOT',
    gameId: GAME,
    seq: 5,
    serverTime: NOW,
    mySeat: 0,
    currentSeat: 0,
    winnerSeat: null,
    endReason: null,
    turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
    deadline: NOW + 20_000,
    sides: [pieces(), pieces()],
    connected: [true, true],
    ...overrides,
  };
}

const action = (seq: number): ActionMessage => ({
  type: 'ACTION',
  gameId: GAME,
  seq,
  deadline: NOW + 20_000,
  serverTime: NOW,
  auto: false,
  events: [{ type: 'TURN_CHANGED', seat: 1 }],
});

function errorBody(code: string, action = 'THROW', gameId: string | null = GAME) {
  return { type: 'ERROR', gameId, action, error: { code, message: `메시지 ${code}` } };
}

function setup() {
  const factory = fakeTransportFactory();
  const store = createGameStore();
  const notify = vi.fn();
  let signedIn = true;
  const listeners = new Set<() => void>();
  const session = {
    getAuth: () => (signedIn ? { userId: 1 } : null),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  let issued = 0;
  const getToken = vi.fn<(forceRefresh: boolean) => Promise<string | null>>(
    async () => `token-${++issued}`,
  );
  const connection: GameConnection = createGameConnection({
    createTransport: factory.create,
    getToken,
    store,
    notify,
    session,
    now: () => NOW,
  });
  return {
    connection,
    store,
    notify,
    getToken,
    instances: factory.instances,
    signOut() {
      signedIn = false;
      listeners.forEach((listener) => listener());
    },
  };
}

type Ctx = ReturnType<typeof setup>;

const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const last = (ctx: Ctx): FakeTransport => ctx.instances[ctx.instances.length - 1];

/** 연결해서 `connected` 상태까지 만든다. */
async function connect(ctx: Ctx) {
  const release = ctx.connection.retain();
  await tick();
  last(ctx).connected();
  return release;
}

/** 판에 들어가 스냅샷까지 받은 상태. */
async function inGame(ctx: Ctx, seq = 5) {
  const release = await connect(ctx);
  ctx.connection.joinGame(GAME);
  last(ctx).deliver('/user/queue/snapshot', snapshot({ seq }));
  return release;
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('연결과 구독', () => {
  it('retain하면 토큰으로 연결하고, 연결되면 사용자 큐 셋을 이 순서로 구독한다', async () => {
    const ctx = setup();

    ctx.connection.retain();
    expect(ctx.store.getState().connection).toBe('connecting');
    await tick();
    expect(ctx.getToken).toHaveBeenCalledWith(false);
    expect(last(ctx).opens).toEqual(['token-1']);
    expect(last(ctx).subscriptions).toEqual([]);

    last(ctx).connected();

    expect(ctx.store.getState().connection).toBe('connected');
    expect(last(ctx).subscriptions).toEqual(USER_QUEUES);
  });

  it('연결된 뒤 joinGame은 토픽을 구독한 다음에 sync를 보낸다', async () => {
    const ctx = setup();
    await connect(ctx);

    ctx.connection.joinGame(GAME);

    expect(last(ctx).subscriptions).toEqual([...USER_QUEUES, TOPIC]);
    expect(last(ctx).published).toEqual([{ destination: SYNC, body: undefined }]);
    expect(ctx.store.getState().game?.gameId).toBe(GAME);
    expect(last(ctx).log.slice(-2)).toEqual([`sub:${TOPIC}`, `pub:${SYNC}`]);
  });

  it('연결되기 전의 joinGame은 연결 직후 같은 순서로 한다', async () => {
    const ctx = setup();
    ctx.connection.retain();
    ctx.connection.joinGame(GAME);
    await tick();
    expect(last(ctx).published).toEqual([]);

    last(ctx).connected();

    expect(last(ctx).subscriptions).toEqual([...USER_QUEUES, TOPIC]);
    expect(last(ctx).published).toEqual([{ destination: SYNC, body: undefined }]);
    expect(last(ctx).log.slice(-2)).toEqual([`sub:${TOPIC}`, `pub:${SYNC}`]);
  });

  it('joinGame을 놓으면 토픽 구독을 풀고 판을 비운다', async () => {
    const ctx = setup();
    await connect(ctx);
    const leave = ctx.connection.joinGame(GAME);

    leave();
    leave();

    expect(last(ctx).unsubscribed).toEqual([TOPIC]);
    expect(ctx.store.getState().game).toBeNull();
  });

  it('MATCH_FOUND를 스토어에 담는다', async () => {
    const ctx = setup();
    await connect(ctx);
    const found = {
      type: 'MATCH_FOUND',
      gameId: GAME,
      mySeat: 0,
      firstSeat: 1,
      mode: 'FRIENDLY',
      opponent: {
        nickname: '상대',
        university: {
          id: 1,
          name: '학교',
          shortName: '학',
          primaryColor: '#123456',
          symbolUrl: null,
        },
        mascot: null,
      },
    };

    last(ctx).deliver('/user/queue/match', found);

    expect(ctx.store.getState().matchFound?.gameId).toBe(GAME);
  });
});

describe('방송과 sync', () => {
  it('순서대로 온 ACTION은 적용하고 sync는 보내지 않는다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);
    const syncsBefore = last(ctx).sentTo(SYNC).length;

    last(ctx).deliver(TOPIC, action(6));
    last(ctx).deliver(TOPIC, action(7));

    expect(ctx.store.getState().game?.seq).toBe(7);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(syncsBefore);
  });

  it('번호가 건너뛰면 sync를 한 번 보내고, 스냅샷이 올 때까지 더 보내지 않는다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);
    const syncsBefore = last(ctx).sentTo(SYNC).length;

    last(ctx).deliver(TOPIC, action(8));
    last(ctx).deliver(TOPIC, action(9));

    expect(ctx.store.getState().game?.seq).toBe(5);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(syncsBefore + 1);

    last(ctx).deliver('/user/queue/snapshot', snapshot({ seq: 9 }));
    last(ctx).deliver(TOPIC, action(12));
    expect(last(ctx).sentTo(SYNC)).toHaveLength(syncsBefore + 2);
  });

  it('스냅샷이 오지 않으면 sync를 다시 보내고, 한도를 넘으면 실패로 알린다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(1);

    await tick(SYNC_RETRY_MS);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(2);

    await tick(SYNC_RETRY_MS * (SYNC_MAX_TRIES - 2));
    expect(last(ctx).sentTo(SYNC)).toHaveLength(SYNC_MAX_TRIES);
    expect(ctx.store.getState().syncFailed).toBe(false);

    await tick(SYNC_RETRY_MS);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(SYNC_MAX_TRIES);
    expect(ctx.store.getState().syncFailed).toBe(true);
    expect(ctx.notify).toHaveBeenCalledWith(
      '게임 상태를 불러오지 못했어요. 새로고침해 주세요.',
      'error',
    );
  });

  it('스냅샷이 오면 재시도를 멈추고 실패 표시를 지운다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);
    await tick(SYNC_RETRY_MS * SYNC_MAX_TRIES);
    expect(ctx.store.getState().syncFailed).toBe(true);

    last(ctx).deliver('/user/queue/snapshot', snapshot());
    const sent = last(ctx).sentTo(SYNC).length;
    await tick(SYNC_RETRY_MS * 10);

    expect(ctx.store.getState().syncFailed).toBe(false);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(sent);
  });

  it('깨진 JSON과 모르는 type은 무시한다', async () => {
    const ctx = setup();
    await inGame(ctx);
    const before = ctx.store.getState().game;

    last(ctx).deliver(TOPIC, '{not json');
    last(ctx).deliver(TOPIC, { type: 'WHAT', gameId: GAME });
    last(ctx).deliver('/user/queue/errors', 'null');
    last(ctx).deliver('/user/queue/match', '[]');

    expect(ctx.store.getState().game).toBe(before);
    expect(ctx.notify).not.toHaveBeenCalled();
  });
});

describe('끊김과 재연결', () => {
  it('ERROR 프레임 없이 소켓이 닫혀도 재연결하고, 새 토큰으로 구독과 sync를 복구한다', async () => {
    const ctx = setup();
    await inGame(ctx);
    const first = last(ctx);

    first.closedBy(null);

    expect(ctx.store.getState().connection).toBe('reconnecting');
    await tick(RECONNECT_BASE_MS - 1);
    expect(ctx.instances).toHaveLength(1);
    await tick(1);
    expect(ctx.instances).toHaveLength(2);
    expect(ctx.getToken).toHaveBeenCalledTimes(2);
    expect(last(ctx).opens).toEqual(['token-2']);

    last(ctx).connected();

    expect(ctx.store.getState().connection).toBe('connected');
    expect(last(ctx).subscriptions).toEqual([...USER_QUEUES, TOPIC]);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(1);
    expect(last(ctx).log.slice(-2)).toEqual([`sub:${TOPIC}`, `pub:${SYNC}`]);
  });

  it('연달아 실패하면 간격이 2배씩 늘고 상한에서 멈추며, 연결에 성공하면 처음으로 돌아간다', async () => {
    const ctx = setup();
    ctx.connection.retain();
    await tick();
    last(ctx).closedBy(null);

    const delays = [1000, 2000, 4000, 8000, 16000, 30000, 30000];
    for (const [index, delay] of delays.entries()) {
      expect(delay).toBeLessThanOrEqual(RECONNECT_MAX_MS);
      await tick(delay - 1);
      expect(ctx.instances).toHaveLength(index + 1);
      await tick(1);
      expect(ctx.instances).toHaveLength(index + 2);
      last(ctx).closedBy(null);
    }

    await tick(30000);
    last(ctx).connected();
    last(ctx).closedBy(null);
    const count = ctx.instances.length;
    await tick(RECONNECT_BASE_MS);
    expect(ctx.instances).toHaveLength(count + 1);
  });

  it('토큰이 거절되면(UNAUTHORIZED) 다음 시도는 새 토큰을 강제로 받는다', async () => {
    const ctx = setup();
    ctx.connection.retain();
    await tick();

    last(ctx).closedBy('UNAUTHORIZED');
    await tick(RECONNECT_BASE_MS);

    expect(ctx.getToken).toHaveBeenNthCalledWith(1, false);
    expect(ctx.getToken).toHaveBeenNthCalledWith(2, true);
    expect(ctx.instances).toHaveLength(2);
  });

  it('연달아 두 번 UNAUTHORIZED면 멈추고, 다시 retain하면 처음부터 시도한다', async () => {
    const ctx = setup();
    ctx.connection.retain();
    await tick();
    last(ctx).closedBy('UNAUTHORIZED');
    await tick(RECONNECT_BASE_MS);

    last(ctx).closedBy('UNAUTHORIZED');

    expect(ctx.store.getState()).toMatchObject({
      connection: 'closed',
      closedReason: 'UNAUTHORIZED',
    });
    await tick(RECONNECT_MAX_MS * 2);
    expect(ctx.instances).toHaveLength(2);

    ctx.connection.retain();
    await tick();
    expect(ctx.instances).toHaveLength(3);
    expect(ctx.store.getState().connection).toBe('connecting');
  });

  it.each(['VERIFICATION_REQUIRED', 'ACCOUNT_SUSPENDED', 'FORBIDDEN'])(
    '%s이면 재시도하지 않고 멈춘다',
    async (code) => {
      const ctx = setup();
      ctx.connection.retain();
      await tick();

      last(ctx).closedBy(code);
      await tick(RECONNECT_MAX_MS * 2);

      expect(ctx.instances).toHaveLength(1);
      expect(ctx.store.getState()).toMatchObject({ connection: 'closed', closedReason: code });
    },
  );

  it('토큰이 없으면(로그인 안 됨) 연결하지 않고 멈춘다', async () => {
    const ctx = setup();
    ctx.getToken.mockResolvedValueOnce(null);

    ctx.connection.retain();
    await tick();

    expect(ctx.instances).toHaveLength(0);
    expect(ctx.store.getState()).toMatchObject({
      connection: 'closed',
      closedReason: 'NO_SESSION',
    });
  });

  it('거절당한 뒤의 강제 재발급이 네트워크 오류로 실패해도, 다음 시도는 다시 강제 재발급한다', async () => {
    const ctx = setup();
    ctx.connection.retain();
    await tick();
    last(ctx).closedBy('UNAUTHORIZED');
    ctx.getToken.mockRejectedValueOnce(new Error('network'));

    await tick(RECONNECT_BASE_MS);
    await tick(RECONNECT_BASE_MS * 2);

    expect(ctx.getToken).toHaveBeenNthCalledWith(2, true);
    expect(ctx.getToken).toHaveBeenNthCalledWith(3, true);
  });

  it('토큰을 받다가 오류가 나면(네트워크) 간격을 두고 다시 시도한다', async () => {
    const ctx = setup();
    ctx.getToken.mockRejectedValueOnce(new Error('network'));

    ctx.connection.retain();
    await tick();
    expect(ctx.instances).toHaveLength(0);
    expect(ctx.store.getState().connection).toBe('reconnecting');

    await tick(RECONNECT_BASE_MS);
    expect(ctx.instances).toHaveLength(1);
  });

  it('닫았다가 다시 연 뒤에 옛 소켓이 뒤늦게 알려 오는 닫힘은 무시한다', async () => {
    const ctx = setup();
    const release = await connect(ctx);
    const old = last(ctx);
    release();
    await tick(IDLE_CLOSE_MS);
    ctx.connection.retain();
    await tick();
    expect(ctx.instances).toHaveLength(2);

    old.closedBy(null);
    await tick(RECONNECT_MAX_MS);

    expect(ctx.instances).toHaveLength(2);
    expect(ctx.store.getState().connection).toBe('connecting');
  });

  it('끊긴 소켓이 뒤늦게 부르는 콜백은 무시한다', async () => {
    const ctx = setup();
    await connect(ctx);
    const first = last(ctx);
    first.closedBy(null);
    await tick(RECONNECT_BASE_MS);
    last(ctx).connected();

    first.closedBy(null);
    first.connected();

    expect(ctx.store.getState().connection).toBe('connected');
    expect(ctx.instances).toHaveLength(2);
  });
});

describe('오류 큐', () => {
  it('일반 오류는 문장을 알리고 요청 잠금을 푼다', async () => {
    const ctx = setup();
    await inGame(ctx);
    ctx.connection.sendThrow();
    expect(ctx.store.getState().awaiting).toBe('THROW');

    last(ctx).deliver('/user/queue/errors', errorBody('NOT_YOUR_TURN'));

    expect(ctx.notify).toHaveBeenCalledWith('메시지 NOT_YOUR_TURN', 'error');
    expect(ctx.store.getState().awaiting).toBeNull();
  });

  it('GAME_STATE_STALE·GAME_BUSY는 알리지 않고 잠금을 풀고 sync한다', async () => {
    const ctx = setup();
    await inGame(ctx);
    last(ctx).deliver('/user/queue/snapshot', snapshot());
    const before = last(ctx).sentTo(SYNC).length;
    ctx.connection.sendThrow();

    last(ctx).deliver('/user/queue/errors', errorBody('GAME_STATE_STALE'));

    expect(ctx.notify).not.toHaveBeenCalled();
    expect(ctx.store.getState().awaiting).toBeNull();
    expect(last(ctx).sentTo(SYNC)).toHaveLength(before + 1);
  });

  it('GAME_NOT_FOUND·NOT_GAME_PLAYER는 gameError로 담고 알린다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);

    last(ctx).deliver('/user/queue/errors', errorBody('NOT_GAME_PLAYER', 'SYNC'));

    expect(ctx.store.getState().gameError).toBe('NOT_GAME_PLAYER');
    expect(ctx.notify).toHaveBeenCalledWith('메시지 NOT_GAME_PLAYER', 'error');
  });

  it('이모티콘 오류는 던지기·이동 잠금을 풀지 않는다', async () => {
    const ctx = setup();
    await inGame(ctx);
    ctx.connection.sendThrow();

    last(ctx).deliver('/user/queue/errors', errorBody('EMOTE_COOLDOWN', 'EMOTE'));

    expect(ctx.store.getState().awaiting).toBe('THROW');
  });
});

describe('요청 보내기', () => {
  it('던지기: 현재 seq를 싣고 잠그며, 잠긴 동안 또 누르면 보내지 않는다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);

    expect(ctx.connection.sendThrow()).toBe(true);
    expect(ctx.connection.sendThrow()).toBe(false);

    expect(last(ctx).sentTo(`/app/games/${GAME}/throw`)).toEqual([
      { destination: `/app/games/${GAME}/throw`, body: '{"seq":5}' },
    ]);
    expect(ctx.store.getState().awaiting).toBe('THROW');
  });

  it('방송이 오면 잠금이 풀린다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);
    ctx.connection.sendThrow();

    last(ctx).deliver(TOPIC, action(6));

    expect(ctx.store.getState().awaiting).toBeNull();
    expect(ctx.connection.sendThrow()).toBe(true);
    expect(last(ctx).sentTo(`/app/games/${GAME}/throw`)[1].body).toBe('{"seq":6}');
  });

  it('방송도 오류도 안 오면 시간이 지나 잠금을 풀고 sync한다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);
    last(ctx).deliver('/user/queue/snapshot', snapshot());
    const before = last(ctx).sentTo(SYNC).length;
    ctx.connection.sendThrow();

    await tick(AWAIT_TIMEOUT_MS - 1);
    expect(ctx.store.getState().awaiting).toBe('THROW');
    await tick(1);

    expect(ctx.store.getState().awaiting).toBeNull();
    expect(last(ctx).sentTo(SYNC)).toHaveLength(before + 1);
  });

  it('이동: 결과와 말을 싣는다', async () => {
    const ctx = setup();
    await inGame(ctx, 5);

    expect(ctx.connection.sendMove('GAE', 2)).toBe(true);

    expect(last(ctx).sentTo(`/app/games/${GAME}/move`)[0].body).toBe(
      '{"seq":5,"result":"GAE","pieceId":2}',
    );
    expect(ctx.store.getState().awaiting).toBe('MOVE');
  });

  it('이모티콘은 잠금과 상관없이 보낸다', async () => {
    const ctx = setup();
    await inGame(ctx);
    ctx.connection.sendThrow();

    expect(ctx.connection.sendEmote('GG')).toBe(true);

    expect(last(ctx).sentTo(`/app/games/${GAME}/emote`)[0].body).toBe('{"emote":"GG"}');
  });

  it('연결 전, 판 없음, 스냅샷 전, 끝난 판에서는 아무것도 보내지 않는다', async () => {
    const ctx = setup();
    expect(ctx.connection.sendThrow()).toBe(false);

    await connect(ctx);
    expect(ctx.connection.sendThrow()).toBe(false);

    ctx.connection.joinGame(GAME);
    expect(ctx.connection.sendThrow()).toBe(false);
    expect(ctx.connection.sendEmote('GG')).toBe(false);

    last(ctx).deliver(
      '/user/queue/snapshot',
      snapshot({ winnerSeat: 1, endReason: 'COMPLETED', deadline: null }),
    );
    expect(ctx.connection.sendThrow()).toBe(false);
    expect(last(ctx).published.filter((f) => f.destination !== SYNC)).toEqual([]);
  });

  it('연결이 끊기면 기다리던 요청의 잠금을 푼다', async () => {
    const ctx = setup();
    await inGame(ctx);
    ctx.connection.sendThrow();

    last(ctx).closedBy(null);

    expect(ctx.store.getState().awaiting).toBeNull();
  });
});

describe('판 구독 거절', () => {
  it.each(['GAME_NOT_FOUND', 'NOT_GAME_PLAYER'])(
    '서버가 판 구독을 %s ERROR 프레임으로 거절하면 gameError로 알리고, 재연결 뒤에는 그 판을 다시 구독하지 않는다',
    async (code) => {
      const ctx = setup();
      await connect(ctx);
      ctx.connection.joinGame(GAME);
      const first = last(ctx);

      first.closedBy(code);
      expect(ctx.store.getState().gameError).toBe(code);
      await tick(RECONNECT_BASE_MS);
      last(ctx).connected();

      expect(ctx.instances).toHaveLength(2);
      expect(last(ctx).subscriptions).toEqual(USER_QUEUES);
      expect(last(ctx).sentTo(SYNC)).toHaveLength(0);
      expect(ctx.store.getState().connection).toBe('connected');
      expect(ctx.store.getState().gameError).toBe(code);
      await tick(RECONNECT_MAX_MS);
      expect(ctx.instances).toHaveLength(2);
    },
  );

  it('다른 판에 다시 들어가면 거절 표시가 사라지고 정상으로 구독한다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);
    last(ctx).closedBy('GAME_NOT_FOUND');
    await tick(RECONNECT_BASE_MS);
    last(ctx).connected();
    const other = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';

    ctx.connection.joinGame(other);

    expect(ctx.store.getState().gameError).toBeNull();
    expect(last(ctx).subscriptions).toContain(`/topic/games/${other}`);
    expect(last(ctx).sentTo(`/app/games/${other}/sync`)).toHaveLength(1);
  });

  it('오류 큐로 거절이 와도 sync 재시도를 멈춘다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(1);

    last(ctx).deliver('/user/queue/errors', errorBody('GAME_NOT_FOUND', 'SYNC'));
    await tick(SYNC_RETRY_MS * (SYNC_MAX_TRIES + 1));

    expect(last(ctx).sentTo(SYNC)).toHaveLength(1);
    expect(ctx.store.getState().syncFailed).toBe(false);
    expect(ctx.notify).toHaveBeenCalledTimes(1);
  });

  it('UUID 모양이 아닌 판 번호는 서버에 보내지 않고 GAME_NOT_FOUND로 처리한다(서버는 FORBIDDEN으로 연결을 닫는다)', async () => {
    const ctx = setup();
    await connect(ctx);

    ctx.connection.joinGame('not-a-uuid');

    expect(ctx.store.getState().gameError).toBe('GAME_NOT_FOUND');
    expect(last(ctx).subscriptions).toEqual(USER_QUEUES);
    expect(last(ctx).published).toEqual([]);
  });
});

describe('스냅샷보다 앞선 방송', () => {
  it('스냅샷을 기다리는 동안 본 ACTION이 스냅샷보다 새 것이면 다시 sync한다', async () => {
    const ctx = setup();
    await connect(ctx);
    ctx.connection.joinGame(GAME);
    last(ctx).deliver(TOPIC, action(6));
    expect(ctx.store.getState().game?.seq).toBe(-1);

    last(ctx).deliver('/user/queue/snapshot', snapshot({ seq: 5 }));
    expect(ctx.store.getState().game?.seq).toBe(5);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(2);

    last(ctx).deliver('/user/queue/snapshot', snapshot({ seq: 6 }));
    expect(ctx.store.getState().game?.seq).toBe(6);
    await tick(SYNC_RETRY_MS * 2);
    expect(last(ctx).sentTo(SYNC)).toHaveLength(2);
  });
});

describe('수명', () => {
  it('모두 놓으면 잠시 뒤 닫고 idle이 된다', async () => {
    const ctx = setup();
    const release = await connect(ctx);

    release();
    release();
    await tick(IDLE_CLOSE_MS - 1);
    expect(last(ctx).closed).toBe(false);
    await tick(1);

    expect(last(ctx).closed).toBe(true);
    expect(ctx.store.getState().connection).toBe('idle');
  });

  it('놓자마자 다시 잡으면(개발 모드 이중 마운트) 닫지도 새로 열지도 않는다', async () => {
    const ctx = setup();
    const release = ctx.connection.retain();
    release();
    ctx.connection.retain();
    await tick();
    last(ctx).connected();
    await tick(IDLE_CLOSE_MS * 3);

    expect(ctx.instances).toHaveLength(1);
    expect(last(ctx).closed).toBe(false);
    expect(ctx.store.getState().connection).toBe('connected');
  });

  it('둘이 잡고 하나만 놓으면 닫지 않는다', async () => {
    const ctx = setup();
    const first = await connect(ctx);
    ctx.connection.retain();

    first();
    await tick(IDLE_CLOSE_MS * 3);

    expect(last(ctx).closed).toBe(false);
  });

  it('로그아웃하면 연결을 닫고 상태를 비운다', async () => {
    const ctx = setup();
    await inGame(ctx);

    ctx.signOut();

    expect(last(ctx).closed).toBe(true);
    expect(ctx.store.getState()).toMatchObject({ connection: 'idle', game: null });
  });

  it('dispose하면 닫고 더는 재연결하지 않는다', async () => {
    const ctx = setup();
    await connect(ctx);
    last(ctx).closedBy(null);

    ctx.connection.dispose();
    await tick(RECONNECT_MAX_MS * 2);

    expect(ctx.instances).toHaveLength(1);
  });
});
