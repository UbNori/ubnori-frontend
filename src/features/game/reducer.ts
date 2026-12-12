import type {
  ActionMessage,
  EmoteCode,
  EndReason,
  GameBroadcast,
  GameEventMessage,
  PieceInfo,
  SnapshotMessage,
  TurnInfo,
} from './protocol';

/** 한 판을 화면이 그리는 데 필요한 상태. 서버 메시지로만 바뀌고, 화면이 규칙을 직접 계산하지 않는다. */
export interface GameState {
  gameId: string;
  /** syncing: 스냅샷을 아직 못 받음. playing: 진행 중. over: 끝남. */
  phase: 'syncing' | 'playing' | 'over';
  /** 마지막으로 반영한 상태 번호. 스냅샷 전에는 -1. */
  seq: number;
  /** 스냅샷을 기다리는 동안 본 `ACTION`의 가장 큰 번호. 스냅샷이 이보다 오래된 것이면 다시 받아야 한다. 없으면 -1. */
  heardSeq: number;
  mySeat: number | null;
  currentSeat: number | null;
  turn: TurnInfo;
  /** 이번 행동의 마감(서버 시각, epoch ms). */
  deadline: number | null;
  /** 서버 시계가 내 시계보다 얼마나 앞서 있는지(ms). `serverTime - 받은 시각`. */
  clockOffset: number;
  /** 자리별 말 4개. */
  sides: PieceInfo[][];
  winnerSeat: number | null;
  endReason: EndReason | null;
  connected: boolean[];
  /** 자리별로 이 시각(epoch ms)까지 돌아오지 않으면 기권패. */
  graceDeadlines: (number | null)[];
  /** 마지막으로 반영한 행동. 연출(이동·잡기·진급)이 읽는다. */
  lastAction: { seq: number; auto: boolean; events: GameEventMessage[] } | null;
  /** 자리별로 마지막에 받은 이모티콘(위치가 자리 번호). `receivedAt`은 내 시계의 받은 시각이다. */
  emotes: ({ emote: EmoteCode; receivedAt: number } | null)[];
}

/** 서버 엔진의 `Turn.start()`: 새 차례는 던질 기회 하나로 시작한다. `TURN_CHANGED`에는 이 값이 실려 오지 않는다. */
const NEW_TURN: TurnInfo = { pending: [], throwsLeft: 1, bonusThrows: 0 };
const NO_TURN: TurnInfo = { pending: [], throwsLeft: 0, bonusThrows: 0 };

export function initialGameState(gameId: string): GameState {
  return {
    gameId,
    phase: 'syncing',
    seq: -1,
    heardSeq: -1,
    mySeat: null,
    currentSeat: null,
    turn: NO_TURN,
    deadline: null,
    clockOffset: 0,
    sides: [],
    winnerSeat: null,
    endReason: null,
    connected: [false, false],
    graceDeadlines: [null, null],
    lastAction: null,
    emotes: [null, null],
  };
}

export interface Applied {
  state: GameState;
  /** 번호가 건너뛰어 서버에서 최신 상태를 다시 받아야 한다. */
  needsSync: boolean;
}

/**
 * 서버 메시지를 상태에 반영한다. 순수 함수이고 시계를 읽지 않는다(받은 시각은 인자로 받는다).
 * `seq` 규칙: 스냅샷은 통째로 교체하고, 그 뒤에는 정확히 다음 번호의 `ACTION`만 적용한다. 이미 본 번호는 버리고,
 * 건너뛴 번호가 오면 적용하지 않고 `needsSync`로 알린다.
 */
export function applyMessage(
  state: GameState,
  message: GameBroadcast | SnapshotMessage,
  receivedAt: number,
): Applied {
  if (message.gameId !== state.gameId) {
    return { state, needsSync: false };
  }
  switch (message.type) {
    case 'SNAPSHOT':
      return applySnapshot(state, message, receivedAt);
    case 'ACTION':
      return applyAction(state, message, receivedAt);
    case 'PRESENCE': {
      if (state.phase === 'syncing') {
        return { state, needsSync: false };
      }
      const connected = [...state.connected];
      const graceDeadlines = [...state.graceDeadlines];
      connected[message.seat] = message.connected;
      graceDeadlines[message.seat] = message.connected ? null : message.graceDeadline;
      return { state: { ...state, connected, graceDeadlines }, needsSync: false };
    }
    case 'EMOTED': {
      // 자리는 0·1뿐이다. 그 밖의 값은 그릴 곳이 없으니 버린다.
      if (message.seat !== 0 && message.seat !== 1) {
        return { state, needsSync: false };
      }
      const emotes = [...state.emotes];
      emotes[message.seat] = { emote: message.emote, receivedAt };
      return { state: { ...state, emotes }, needsSync: false };
    }
  }
}

function applySnapshot(state: GameState, message: SnapshotMessage, receivedAt: number): Applied {
  if (message.seq < state.seq) {
    return { state, needsSync: false };
  }
  return {
    state: {
      ...state,
      phase: message.winnerSeat === null ? 'playing' : 'over',
      seq: message.seq,
      mySeat: message.mySeat,
      currentSeat: message.currentSeat,
      turn: message.turn,
      deadline: message.deadline,
      clockOffset: message.serverTime - receivedAt,
      sides: message.sides,
      winnerSeat: message.winnerSeat,
      endReason: message.endReason,
      connected: message.connected,
      graceDeadlines: [null, null],
    },
    // 서버는 `sync`를 잠금 없이 읽어 보내므로, 스냅샷보다 나중 행동의 방송이 먼저 올 수 있다. 그 행동을 놓쳤으니 다시 받는다.
    needsSync: state.phase === 'syncing' && state.heardSeq > message.seq,
  };
}

function applyAction(state: GameState, message: ActionMessage, receivedAt: number): Applied {
  if (state.phase === 'syncing') {
    // 스냅샷 전이라 적용은 못 하지만, 스냅샷이 이보다 오래된 것으로 오면 알아챌 수 있게 번호를 기억한다.
    return {
      state: message.seq > state.heardSeq ? { ...state, heardSeq: message.seq } : state,
      needsSync: false,
    };
  }
  if (message.seq <= state.seq) {
    return { state, needsSync: false };
  }
  if (message.seq !== state.seq + 1) {
    return { state, needsSync: true };
  }
  const next = message.events.reduce(applyEvent, state);
  return {
    state: {
      ...next,
      seq: message.seq,
      deadline: message.deadline,
      clockOffset: message.serverTime - receivedAt,
      lastAction: { seq: message.seq, auto: message.auto, events: message.events },
    },
    needsSync: false,
  };
}

function withPieces(
  state: GameState,
  seat: number,
  pieceIds: number[],
  to: Pick<PieceInfo, 'state' | 'node'>,
): GameState {
  const sides = state.sides.map((side, index) =>
    index === seat
      ? side.map((piece) => (pieceIds.includes(piece.id) ? { ...piece, ...to } : piece))
      : side,
  );
  return { ...state, sides };
}

function applyEvent(state: GameState, event: GameEventMessage): GameState {
  switch (event.type) {
    case 'THROWN':
      return { ...state, turn: event.turn };
    case 'MOVED': {
      const { step } = event;
      const destination: Pick<PieceInfo, 'state' | 'node'> = step.finished
        ? { state: 'FINISHED', node: null }
        : step.returnedToWaiting || step.to === null
          ? { state: 'WAITING', node: null }
          : { state: 'ON_BOARD', node: step.to };
      return { ...withPieces(state, event.seat, step.pieceIds, destination), turn: event.turn };
    }
    case 'CAPTURED':
      return withPieces(state, event.capturedSeat, event.pieceIds, {
        state: 'WAITING',
        node: null,
      });
    case 'GRADE_UP':
      // 말이 났다는 상태 변화는 MOVED가 이미 반영했다. 진급 연출은 lastAction의 이벤트가 맡는다.
      return state;
    case 'TURN_CHANGED':
      return { ...state, currentSeat: event.seat, turn: NEW_TURN };
    case 'GAME_OVER':
      return {
        ...state,
        phase: 'over',
        winnerSeat: event.winnerSeat,
        endReason: event.reason,
        turn: NO_TURN,
      };
  }
}

/** 이번 행동의 남은 시간(ms). 서버 시계와의 차이를 보정해 표시용으로만 쓴다(판정은 서버). 마감이 없으면 null. */
export function remainingMs(state: GameState, now: number): number | null {
  if (state.deadline === null) {
    return null;
  }
  return Math.max(0, state.deadline - (now + state.clockOffset));
}

/** 날아간(졸업 완주) 말의 수. */
export function finishedCount(state: GameState, seat: number): number {
  return (state.sides[seat] ?? []).filter((piece) => piece.state === 'FINISHED').length;
}

/** 학년. 1학년으로 시작해 말이 날 때마다 오르고 4학년에서 멈춘다. */
export function gradeOf(state: GameState, seat: number): number {
  return Math.min(finishedCount(state, seat) + 1, 4);
}
