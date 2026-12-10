/**
 * 서버(STOMP)와 주고받는 메시지의 모양. 서버의 `GameMessages`·`MatchMessages`와 글자 그대로 같다(백엔드 README "실시간 연결").
 * 값이 없는 필드도 서버가 `null`로 내므로 빠지지 않는다.
 */

export type YutResult = 'DO' | 'GAE' | 'GEOL' | 'YUT' | 'MO' | 'BACK_DO';
export type PieceStateName = 'WAITING' | 'ON_BOARD' | 'FINISHED';
export type EndReason = 'COMPLETED' | 'IDLE_FORFEIT' | 'ABSENT_FORFEIT';
export type EmoteCode = 'GOOD_LUCK' | 'NICE' | 'WOW' | 'OOPS' | 'THANKS' | 'SORRY' | 'CHEER' | 'GG';
export type GameMode = 'QUICK' | 'FRIENDLY';

/** 던지기·이동 직후의 차례 상태. */
export interface TurnInfo {
  pending: YutResult[];
  throwsLeft: number;
  bonusThrows: number;
}

export interface PieceInfo {
  id: number;
  state: PieceStateName;
  /** 판 위(`ON_BOARD`)일 때만 칸 번호. */
  node: number | null;
}

/** 말(업힌 묶음)이 이동한 한 걸음. */
export interface MoveStep {
  pieceIds: number[];
  result: YutResult;
  from: number;
  path: number[];
  /** 멈춘 칸. 날기·입학 대기 복귀면 null. */
  to: number | null;
  finished: boolean;
  returnedToWaiting: boolean;
  stackedWith: number[];
}

export type GameEventMessage =
  | { type: 'THROWN'; seat: number; result: YutResult; turn: TurnInfo }
  | { type: 'MOVED'; seat: number; step: MoveStep; turn: TurnInfo }
  | { type: 'CAPTURED'; seat: number; capturedSeat: number; pieceIds: number[]; node: number }
  | { type: 'GRADE_UP'; seat: number; finishedCount: number; grade: number; graduated: boolean }
  | { type: 'TURN_CHANGED'; seat: number }
  | { type: 'GAME_OVER'; winnerSeat: number; reason: EndReason };

/** 행동 한 번의 결과. `seq`는 이 행동을 반영한 뒤의 상태 번호다. */
export interface ActionMessage {
  type: 'ACTION';
  gameId: string;
  seq: number;
  /** 다음 행동의 마감(서버 시각, epoch ms). 끝난 판이면 null. */
  deadline: number | null;
  serverTime: number;
  /** 서버가 시간 초과로 대신 한 행동이면 true. */
  auto: boolean;
  events: GameEventMessage[];
}

/** 지금 상태 전체. `sync`에 대한 답으로 요청한 사람에게만 온다. */
export interface SnapshotMessage {
  type: 'SNAPSHOT';
  gameId: string;
  seq: number;
  serverTime: number;
  mySeat: number;
  currentSeat: number;
  winnerSeat: number | null;
  endReason: EndReason | null;
  turn: TurnInfo;
  deadline: number | null;
  sides: PieceInfo[][];
  connected: boolean[];
}

/** 자리의 접속 상태가 바뀌었다. `seq`가 없다. */
export interface PresenceMessage {
  type: 'PRESENCE';
  gameId: string;
  seat: number;
  connected: boolean;
  /** 끊긴 자리가 이 시각(epoch ms)까지 돌아오지 않으면 기권패. 접속 중이면 null. */
  graceDeadline: number | null;
}

/** 이모티콘. `seq`가 없다. */
export interface EmotedMessage {
  type: 'EMOTED';
  gameId: string;
  seat: number;
  emote: EmoteCode;
}

/** 요청이 거절됐다는 알림(`/user/queue/errors`). STOMP ERROR 프레임이 아니라서 연결은 유지된다. */
export interface ErrorMessage {
  type: 'ERROR';
  gameId: string | null;
  action: string;
  error: { code: string; message: string };
}

export interface Opponent {
  nickname: string;
  university: {
    id: number;
    name: string;
    shortName: string;
    primaryColor: string;
    symbolUrl: string | null;
  };
  mascot: { name: string; imageUrl: string; pieceSpriteUrl: string } | null;
}

/** 판이 만들어졌다는 것: 짝 알림(`MATCH_FOUND`)과 매칭·방 상태 응답이 함께 가진 부분. 선공·모드는 알림에만 있다. */
export interface MatchInfo {
  gameId: string;
  mySeat: number;
  opponent: Opponent;
}

/** 짝이 지어져 판이 만들어졌다(`/user/queue/match`). */
export interface MatchFoundMessage extends MatchInfo {
  type: 'MATCH_FOUND';
  firstSeat: number;
  mode: GameMode;
}

/** 판 토픽(`/topic/games/{id}`)으로 오는 메시지. */
export type GameBroadcast = ActionMessage | PresenceMessage | EmotedMessage;

function parseObject(body: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(body);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** 판 토픽의 메시지를 읽는다. 깨졌거나 모르는 종류거나 필수 필드가 없으면 null(던지지 않는다). */
export function parseGameBroadcast(body: string): GameBroadcast | null {
  const value = parseObject(body);
  if (!value || !isString(value.gameId)) {
    return null;
  }
  switch (value.type) {
    case 'ACTION':
      return isNumber(value.seq) && isNumber(value.serverTime) && Array.isArray(value.events)
        ? (value as unknown as ActionMessage)
        : null;
    case 'PRESENCE':
      return isNumber(value.seat) ? (value as unknown as PresenceMessage) : null;
    case 'EMOTED':
      return isNumber(value.seat) && isString(value.emote)
        ? (value as unknown as EmotedMessage)
        : null;
    default:
      return null;
  }
}

export function parseSnapshot(body: string): SnapshotMessage | null {
  const value = parseObject(body);
  if (
    value?.type !== 'SNAPSHOT' ||
    !isString(value.gameId) ||
    !isNumber(value.seq) ||
    !isNumber(value.mySeat) ||
    !Array.isArray(value.sides) ||
    !Array.isArray(value.connected)
  ) {
    return null;
  }
  return value as unknown as SnapshotMessage;
}

export function parseErrorMessage(body: string): ErrorMessage | null {
  const value = parseObject(body);
  const error = value?.error as Record<string, unknown> | undefined;
  if (value?.type !== 'ERROR' || !error || !isString(error.code) || !isString(error.message)) {
    return null;
  }
  return value as unknown as ErrorMessage;
}

export function parseMatchFound(body: string): MatchFoundMessage | null {
  const value = parseObject(body);
  if (
    value?.type !== 'MATCH_FOUND' ||
    !isString(value.gameId) ||
    !isNumber(value.mySeat) ||
    typeof value.opponent !== 'object' ||
    value.opponent === null
  ) {
    return null;
  }
  return value as unknown as MatchFoundMessage;
}
