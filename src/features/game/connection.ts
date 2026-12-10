import type { GameErrorCode, GameStore } from './gameStore';
import {
  parseErrorMessage,
  parseGameBroadcast,
  parseMatchFound,
  parseSnapshot,
  type EmoteCode,
  type YutResult,
} from './protocol';
import type { Transport } from './transport';

/** 첫 재연결까지의 간격. 연달아 실패하면 2배씩 늘어난다. */
export const RECONNECT_BASE_MS = 1000;
export const RECONNECT_MAX_MS = 30_000;
/** 스냅샷이 이 안에 오지 않으면 `sync`를 다시 보낸다. */
export const SYNC_RETRY_MS = 3000;
/** `sync`를 이만큼 보내도 스냅샷이 없으면 실패로 알린다. */
export const SYNC_MAX_TRIES = 5;
/** 던지기·이동을 보낸 뒤 방송도 오류도 없으면 잠금을 풀고 다시 맞춘다. */
export const AWAIT_TIMEOUT_MS = 5000;
/** 연결을 쓰는 곳이 모두 사라진 뒤 이 시간이 지나야 닫는다(곧바로 다시 쓰는 경우를 위해). */
export const IDLE_CLOSE_MS = 1000;

/** 재시도해도 소용없어 연결을 멈추는 서버의 오류 코드. */
const FATAL_CODES = new Set(['VERIFICATION_REQUIRED', 'ACCOUNT_SUSPENDED', 'FORBIDDEN']);

/** 서버가 만드는 판 번호의 모양(소문자 UUID). 다른 모양을 구독하면 서버가 FORBIDDEN으로 연결 자체를 닫는다. */
const GAME_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const GAME_REJECTIONS = new Set(['GAME_NOT_FOUND', 'NOT_GAME_PLAYER']);

const MATCH_QUEUE = '/user/queue/match';
const ERRORS_QUEUE = '/user/queue/errors';
const SNAPSHOT_QUEUE = '/user/queue/snapshot';

export interface GameConnectionOptions {
  /** 연결 시도마다 새 전송 계층을 만든다. */
  createTransport: () => Transport;
  /** 연결할 때 쓸 토큰. `forceRefresh`는 서버가 지금 토큰을 거절했을 때. null이면 로그인이 풀린 것이다. */
  getToken: (forceRefresh: boolean) => Promise<string | null>;
  store: GameStore;
  /** 사용자에게 알린다(토스트). */
  notify: (message: string, tone: 'info' | 'error') => void;
  /** 로그인 상태(`api.session`). 로그아웃되면 연결을 닫고 상태를 비운다. */
  session: { getAuth(): unknown; subscribe(listener: () => void): () => void };
  now?: () => number;
}

export interface GameConnection {
  /** 연결이 필요하다고 알린다. 돌려주는 함수로 놓는다. 쓰는 곳이 하나도 없으면 잠시 뒤 닫는다. */
  retain(): () => void;
  /** 이 판을 구독하고 `sync`한다. 돌려주는 함수로 나간다. */
  joinGame(gameId: string): () => void;
  /** 보냈으면 true. 연결 전·판 없음·진행 중이 아님·이미 기다리는 중이면 false. */
  sendThrow(): boolean;
  sendMove(result: YutResult, pieceId: number): boolean;
  sendEmote(emote: EmoteCode): boolean;
  /** 서버에서 최신 상태(스냅샷)를 다시 받는다. */
  requestSync(): void;
  dispose(): void;
}

type Phase = 'idle' | 'active' | 'stopped';

/**
 * STOMP 연결을 관리한다. 화면(React) 밖의 객체라서 개발 모드의 이중 마운트나 화면 이동과 상관없이 접속 순서를 지킨다.
 * - 연결할 때마다 새 토큰으로 연다. 구독이 끝난 뒤에만 `sync`를 보낸다.
 * - 소켓이 닫히면(ERROR 프레임이 유실돼도) 간격을 늘려 가며 다시 연결하고, 구독과 `sync`를 복구한다.
 * - 판 방송은 `seq` 규칙(reducer)대로 적용하고, 번호가 건너뛰면 `sync`한다.
 */
export function createGameConnection(options: GameConnectionOptions): GameConnection {
  const { createTransport, getToken, store, notify, session } = options;
  const now = options.now ?? Date.now;

  let phase: Phase = 'idle';
  let retainCount = 0;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;
  /** 로그인 상태를 지켜보는 구독. 연결을 쓰는 곳이 있는 동안만 둔다(만들기만 하고 쓰지 않는 인스턴스가 구독을 남기지 않게). */
  let unwatchSession: (() => void) | null = null;

  // 연결 시도
  let attemptId = 0;
  let transport: Transport | null = null;
  let gameUnsub: (() => void) | null = null;
  let failures = 0;
  let unauthorizedStreak = 0;
  let forceRefreshNext = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  // 판
  /** `rejected`: 서버가 이 판의 구독을 거절했다(없는 판, 참가자 아님). 재연결해도 다시 구독하지 않는다. */
  let joined: { gameId: string; token: number; rejected: boolean } | null = null;
  let joinCounter = 0;
  let syncPending = false;
  let syncTries = 0;
  let syncTimer: ReturnType<typeof setTimeout> | null = null;
  let awaitCounter = 0;
  let awaitTimer: ReturnType<typeof setTimeout> | null = null;

  const isConnected = () => store.getState().connection === 'connected' && transport !== null;

  function clearTimer(timer: ReturnType<typeof setTimeout> | null) {
    if (timer) {
      clearTimeout(timer);
    }
  }

  // ---- sync -------------------------------------------------------------------------------

  function stopSync() {
    clearTimer(syncTimer);
    syncTimer = null;
    syncPending = false;
    syncTries = 0;
  }

  function sendSync() {
    if (!joined || joined.rejected || !isConnected()) {
      return;
    }
    syncTries += 1;
    transport?.publish(`/app/games/${joined.gameId}/sync`);
    syncTimer = setTimeout(() => {
      if (syncTries >= SYNC_MAX_TRIES) {
        stopSync();
        store.getState().setSyncFailed(true);
        notify('게임 상태를 불러오지 못했어요. 새로고침해 주세요.', 'error');
        return;
      }
      sendSync();
    }, SYNC_RETRY_MS);
  }

  /** 스냅샷이 올 때까지 `sync`를 보낸다. 이미 기다리는 중이면 더 보내지 않는다. */
  function requestSync() {
    if (syncPending || !joined || joined.rejected || !isConnected()) {
      return;
    }
    syncPending = true;
    syncTries = 0;
    sendSync();
  }

  // ---- 받기 -------------------------------------------------------------------------------

  function onBroadcast(body: string) {
    const message = parseGameBroadcast(body);
    if (message && store.getState().receive(message, now())) {
      requestSync();
    }
  }

  function onSnapshot(body: string) {
    const message = parseSnapshot(body);
    if (!message) {
      return;
    }
    const needsSync = store.getState().receive(message, now());
    if (message.gameId === joined?.gameId) {
      stopSync();
      store.getState().setSyncFailed(false);
      if (needsSync) {
        requestSync();
      }
    }
  }

  function onMatch(body: string) {
    const message = parseMatchFound(body);
    if (message) {
      store.getState().setMatchFound(message);
    }
  }

  function onErrors(body: string) {
    const message = parseErrorMessage(body);
    if (!message) {
      return;
    }
    const { code } = message.error;
    if (message.action === 'THROW' || message.action === 'MOVE') {
      store.getState().setAwaiting(null);
    }
    // 두 번 눌렀거나 서버가 같은 판을 처리 중이었다. 사용자 잘못이 아니므로 알리지 않고 서버 기준으로 다시 맞춘다.
    if (code === 'GAME_STATE_STALE' || code === 'GAME_BUSY') {
      requestSync();
      return;
    }
    if (GAME_REJECTIONS.has(code)) {
      rejectGame(code as GameErrorCode);
    }
    notify(message.error.message, 'error');
  }

  /** 이 판은 들어갈 수 없다: 더 구독도 `sync`도 하지 않고 화면이 안내할 수 있게 알린다(연결 자체는 로비를 위해 둔다). */
  function rejectGame(code: GameErrorCode) {
    if (joined) {
      joined.rejected = true;
    }
    stopSync();
    store.getState().setGameError(code);
  }

  // ---- 구독 -------------------------------------------------------------------------------

  function subscribeGame() {
    if (!joined || joined.rejected || !transport) {
      return;
    }
    gameUnsub?.();
    gameUnsub = transport.subscribe(`/topic/games/${joined.gameId}`, onBroadcast);
  }

  function onConnected(connected: Transport) {
    failures = 0;
    unauthorizedStreak = 0;
    store.getState().setConnection('connected');
    // 사용자 큐는 연결과 함께 사라지므로 따로 풀지 않는다.
    connected.subscribe(MATCH_QUEUE, onMatch);
    connected.subscribe(ERRORS_QUEUE, onErrors);
    connected.subscribe(SNAPSHOT_QUEUE, onSnapshot);
    if (joined) {
      // 구독을 먼저 하고 sync한다. 반대로 하면 그 사이의 행동이 빠진다.
      subscribeGame();
      requestSync();
    }
  }

  // ---- 연결 수명 --------------------------------------------------------------------------

  /** 지금 연결과 기다리던 일을 모두 접는다. 그 시도가 뒤늦게 부르는 콜백은 무시된다. */
  function teardown() {
    attemptId += 1;
    clearTimer(reconnectTimer);
    reconnectTimer = null;
    clearTimer(awaitTimer);
    awaitTimer = null;
    awaitCounter += 1;
    stopSync();
    gameUnsub = null;
    transport?.close();
    transport = null;
  }

  function stop(reason: string) {
    teardown();
    phase = 'stopped';
    store.getState().setConnection('closed', reason);
  }

  function shutdown() {
    teardown();
    phase = 'idle';
    store.getState().setConnection('idle');
  }

  function scheduleReconnect() {
    if (disposed || phase !== 'active') {
      return;
    }
    const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** failures);
    failures += 1;
    store.getState().setConnection('reconnecting');
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      void connect();
    }, delay);
  }

  function onClosed(errorCode: string | null) {
    transport = null;
    gameUnsub = null;
    stopSync();
    clearTimer(awaitTimer);
    awaitTimer = null;
    awaitCounter += 1;
    store.getState().setAwaiting(null);

    // 판 구독이 거절되면 서버가 ERROR 프레임을 보내고 연결을 닫는다. 같은 판을 또 구독하면 같은 일이 반복되므로 판만 포기한다.
    if (errorCode && GAME_REJECTIONS.has(errorCode)) {
      rejectGame(errorCode as GameErrorCode);
      notify(
        errorCode === 'GAME_NOT_FOUND' ? '찾을 수 없는 판이에요.' : '참가자가 아닌 판이에요.',
        'error',
      );
      scheduleReconnect();
      return;
    }
    if (errorCode && FATAL_CODES.has(errorCode)) {
      stop(errorCode);
      return;
    }
    if (errorCode === 'UNAUTHORIZED') {
      unauthorizedStreak += 1;
      if (unauthorizedStreak >= 2) {
        stop('UNAUTHORIZED');
        return;
      }
      forceRefreshNext = true;
    } else {
      unauthorizedStreak = 0;
    }
    scheduleReconnect();
  }

  async function connect() {
    if (disposed || phase !== 'active') {
      return;
    }
    const id = ++attemptId;
    if (store.getState().connection !== 'reconnecting') {
      store.getState().setConnection('connecting');
    }
    const forceRefresh = forceRefreshNext;
    forceRefreshNext = false;

    let token: string | null;
    try {
      token = await getToken(forceRefresh);
    } catch {
      // 네트워크·서버 오류: 로그인이 풀린 것이 아니므로 다시 시도한다. 강제 재발급은 아직 못 했으니 다음에도 요청한다.
      if (id === attemptId) {
        forceRefreshNext = forceRefresh;
        scheduleReconnect();
      }
      return;
    }
    if (id !== attemptId) {
      return;
    }
    if (token === null) {
      stop('NO_SESSION');
      return;
    }

    const next = createTransport();
    transport = next;
    let finished = false;
    next.open(token, {
      onConnected: () => {
        if (id === attemptId && !finished) {
          onConnected(next);
        }
      },
      onClosed: ({ errorCode }) => {
        if (id === attemptId && !finished) {
          finished = true;
          onClosed(errorCode);
        }
      },
    });
  }

  function start() {
    phase = 'active';
    failures = 0;
    unauthorizedStreak = 0;
    forceRefreshNext = false;
    void connect();
  }

  function watchSession() {
    unwatchSession ??= session.subscribe(() => {
      if (disposed) {
        return;
      }
      if (!session.getAuth()) {
        shutdown();
        store.getState().reset();
        joined = null;
      } else if (retainCount > 0 && phase !== 'active') {
        start();
      }
    });
  }

  function unwatch() {
    unwatchSession?.();
    unwatchSession = null;
  }

  // ---- 요청 보내기 ------------------------------------------------------------------------

  function canAct(): boolean {
    const { game } = store.getState();
    return isConnected() && game?.phase === 'playing';
  }

  function beginAwait(kind: 'THROW' | 'MOVE') {
    store.getState().setAwaiting(kind);
    const id = ++awaitCounter;
    clearTimer(awaitTimer);
    awaitTimer = setTimeout(() => {
      awaitTimer = null;
      if (id === awaitCounter && store.getState().awaiting !== null) {
        store.getState().setAwaiting(null);
        requestSync();
      }
    }, AWAIT_TIMEOUT_MS);
  }

  function sendAction(kind: 'THROW' | 'MOVE', path: string, body: Record<string, unknown>) {
    const { game, awaiting } = store.getState();
    if (!canAct() || awaiting !== null || !game || !transport) {
      return false;
    }
    transport.publish(
      `/app/games/${game.gameId}/${path}`,
      JSON.stringify({ seq: game.seq, ...body }),
    );
    beginAwait(kind);
    return true;
  }

  // ---- 공개 ------------------------------------------------------------------------------

  return {
    retain() {
      retainCount += 1;
      clearTimer(idleTimer);
      idleTimer = null;
      watchSession();
      if (phase !== 'active') {
        start();
      }
      let released = false;
      return () => {
        if (released) {
          return;
        }
        released = true;
        retainCount -= 1;
        if (retainCount === 0) {
          idleTimer = setTimeout(() => {
            idleTimer = null;
            shutdown();
            unwatch();
          }, IDLE_CLOSE_MS);
        }
      };
    },

    joinGame(gameId) {
      gameUnsub?.();
      gameUnsub = null;
      stopSync();
      const token = ++joinCounter;
      const rejected = !GAME_ID_PATTERN.test(gameId);
      joined = { gameId, token, rejected };
      store.getState().joinGame(gameId);
      if (rejected) {
        store.getState().setGameError('GAME_NOT_FOUND');
      } else if (isConnected()) {
        subscribeGame();
        requestSync();
      }
      return () => {
        if (joined?.token !== token) {
          return;
        }
        gameUnsub?.();
        gameUnsub = null;
        joined = null;
        stopSync();
        store.getState().leaveGame();
      };
    },

    sendThrow: () => sendAction('THROW', 'throw', {}),

    sendMove: (result, pieceId) => sendAction('MOVE', 'move', { result, pieceId }),

    sendEmote(emote) {
      const { game } = store.getState();
      if (!canAct() || !game || !transport) {
        return false;
      }
      transport.publish(`/app/games/${game.gameId}/emote`, JSON.stringify({ emote }));
      return true;
    },

    requestSync,

    dispose() {
      disposed = true;
      unwatch();
      clearTimer(idleTimer);
      idleTimer = null;
      teardown();
      phase = 'idle';
    },
  };
}
