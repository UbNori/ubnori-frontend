import { describe, expect, it } from 'vitest';
import { parseErrorMessage, parseGameBroadcast, parseMatchFound, parseSnapshot } from './protocol';

const action = {
  type: 'ACTION',
  gameId: 'g1',
  seq: 7,
  deadline: 1764800020000,
  serverTime: 1764800000000,
  auto: false,
  events: [
    {
      type: 'MOVED',
      seat: 0,
      step: {
        pieceIds: [0],
        result: 'DO',
        from: 0,
        path: [1],
        to: 1,
        finished: false,
        returnedToWaiting: false,
        stackedWith: [],
      },
      turn: { pending: [], throwsLeft: 0, bonusThrows: 0 },
    },
    { type: 'TURN_CHANGED', seat: 1 },
  ],
};

const snapshot = {
  type: 'SNAPSHOT',
  gameId: 'g1',
  seq: 12,
  serverTime: 1764800000000,
  mySeat: 0,
  currentSeat: 1,
  winnerSeat: null,
  endReason: null,
  turn: { pending: ['GAE'], throwsLeft: 0, bonusThrows: 0 },
  deadline: 1764800019000,
  sides: [
    [
      { id: 0, state: 'ON_BOARD', node: 7 },
      { id: 1, state: 'WAITING', node: null },
    ],
    [
      { id: 0, state: 'WAITING', node: null },
      { id: 1, state: 'FINISHED', node: null },
    ],
  ],
  connected: [true, false],
};

describe('parseGameBroadcast', () => {
  it('ACTION 메시지를 읽는다', () => {
    const message = parseGameBroadcast(JSON.stringify(action));

    expect(message).toMatchObject({ type: 'ACTION', gameId: 'g1', seq: 7, auto: false });
    const first = message?.type === 'ACTION' ? message.events[0] : null;
    expect(first?.type === 'MOVED' && first.step.path).toEqual([1]);
  });

  it('PRESENCE와 EMOTED를 읽는다', () => {
    const presence = {
      type: 'PRESENCE',
      gameId: 'g1',
      seat: 1,
      connected: false,
      graceDeadline: 5,
    };
    const emoted = { type: 'EMOTED', gameId: 'g1', seat: 1, emote: 'GG' };

    expect(parseGameBroadcast(JSON.stringify(presence))).toEqual(presence);
    expect(parseGameBroadcast(JSON.stringify(emoted))).toEqual(emoted);
  });

  it('깨진 JSON이면 null', () => {
    expect(parseGameBroadcast('{')).toBeNull();
    expect(parseGameBroadcast('null')).toBeNull();
    expect(parseGameBroadcast('"text"')).toBeNull();
  });

  it('모르는 type이면 null', () => {
    expect(parseGameBroadcast(JSON.stringify({ type: 'WHAT', gameId: 'g1' }))).toBeNull();
  });

  it('필수 필드가 없으면 null', () => {
    expect(parseGameBroadcast(JSON.stringify({ type: 'ACTION', gameId: 'g1' }))).toBeNull();
  });

  it('SNAPSHOT은 방송으로 읽지 않는다', () => {
    expect(parseGameBroadcast(JSON.stringify(snapshot))).toBeNull();
  });
});

describe('parseSnapshot', () => {
  it('SNAPSHOT 메시지를 읽는다', () => {
    const message = parseSnapshot(JSON.stringify(snapshot));

    expect(message?.sides[0][0]).toEqual({ id: 0, state: 'ON_BOARD', node: 7 });
    expect(message?.connected).toEqual([true, false]);
  });

  it('다른 종류나 깨진 JSON이면 null', () => {
    expect(parseSnapshot(JSON.stringify(action))).toBeNull();
    expect(parseSnapshot('not json')).toBeNull();
  });
});

describe('parseErrorMessage', () => {
  it('오류 코드와 문장을 읽는다', () => {
    const body = {
      type: 'ERROR',
      gameId: 'g1',
      action: 'MOVE',
      error: { code: 'NOT_YOUR_TURN', message: '내 차례가 아닙니다.' },
    };

    expect(parseErrorMessage(JSON.stringify(body))?.error).toEqual({
      code: 'NOT_YOUR_TURN',
      message: '내 차례가 아닙니다.',
    });
  });

  it('오류 정보가 없으면 null', () => {
    expect(parseErrorMessage(JSON.stringify({ type: 'ERROR', gameId: 'g1' }))).toBeNull();
  });
});

describe('parseMatchFound', () => {
  it('마스코트와 심볼이 없는 상대도 읽는다', () => {
    const body = {
      type: 'MATCH_FOUND',
      gameId: 'g1',
      mySeat: 0,
      firstSeat: 1,
      mode: 'QUICK',
      opponent: {
        nickname: '상대',
        university: {
          id: 3,
          name: '국립경국대학교',
          shortName: '경국대',
          primaryColor: '#123456',
          symbolUrl: null,
        },
        mascot: null,
      },
    };

    const message = parseMatchFound(JSON.stringify(body));

    expect(message?.opponent.mascot).toBeNull();
    expect(message?.opponent.university.symbolUrl).toBeNull();
    expect(message?.firstSeat).toBe(1);
  });
});
