import { describe, expect, it } from 'vitest';
import type {
  ActionMessage,
  GameEventMessage,
  MoveStep,
  PieceInfo,
  SnapshotMessage,
  TurnInfo,
} from './protocol';
import {
  applyMessage,
  finishedCount,
  gradeOf,
  initialGameState,
  remainingMs,
  type GameState,
} from './reducer';

const NOW = 1_000_000;

const fresh = (): PieceInfo[] =>
  [0, 1, 2, 3].map((id) => ({ id, state: 'WAITING' as const, node: null }));

function snapshot(overrides: Partial<SnapshotMessage> = {}): SnapshotMessage {
  return {
    type: 'SNAPSHOT',
    gameId: 'g1',
    seq: 5,
    serverTime: NOW,
    mySeat: 0,
    currentSeat: 0,
    winnerSeat: null,
    endReason: null,
    turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
    deadline: NOW + 20_000,
    sides: [fresh(), fresh()],
    connected: [true, true],
    ...overrides,
  };
}

function action(
  seq: number,
  events: GameEventMessage[],
  overrides: Partial<ActionMessage> = {},
): ActionMessage {
  return {
    type: 'ACTION',
    gameId: 'g1',
    seq,
    deadline: NOW + 20_000,
    serverTime: NOW,
    auto: false,
    events,
    ...overrides,
  };
}

function step(overrides: Partial<MoveStep>): MoveStep {
  return {
    pieceIds: [0],
    result: 'DO',
    from: 0,
    path: [1],
    to: 1,
    finished: false,
    returnedToWaiting: false,
    stackedWith: [],
    ...overrides,
  };
}

const idle: TurnInfo = { pending: [], throwsLeft: 0, bonusThrows: 0 };

/** 스냅샷을 받아 판이 시작된(playing) 상태. */
function playing(overrides: Partial<SnapshotMessage> = {}): GameState {
  return applyMessage(initialGameState('g1'), snapshot(overrides), NOW).state;
}

describe('스냅샷', () => {
  it('스냅샷 전의 ACTION은 적용하지 않는다(번호만 기억한다)', () => {
    const before = initialGameState('g1');

    const result = applyMessage(before, action(6, [{ type: 'TURN_CHANGED', seat: 1 }]), NOW);

    expect(result.state).toEqual({ ...before, heardSeq: 6 });
    expect(result.state.lastAction).toBeNull();
    expect(result.needsSync).toBe(false);
  });

  it('스냅샷이 오면 그 seq로 교체하고 playing이 된다', () => {
    const state = playing({ seq: 12, currentSeat: 1, mySeat: 1 });

    expect(state).toMatchObject({ phase: 'playing', seq: 12, currentSeat: 1, mySeat: 1 });
    expect(state.sides).toHaveLength(2);
    expect(state.connected).toEqual([true, true]);
    expect(state.graceDeadlines).toEqual([null, null]);
  });

  it('끝난 판의 스냅샷은 over이고 winnerSeat가 있다', () => {
    const state = playing({ winnerSeat: 1, endReason: 'IDLE_FORFEIT', deadline: null });

    expect(state).toMatchObject({ phase: 'over', winnerSeat: 1, endReason: 'IDLE_FORFEIT' });
    expect(state.deadline).toBeNull();
  });

  it('더 오래된 스냅샷은 무시한다', () => {
    const state = playing({ seq: 5 });

    const result = applyMessage(state, snapshot({ seq: 3 }), NOW);

    expect(result.state).toBe(state);
  });

  it('다른 판의 메시지는 상태를 바꾸지 않는다', () => {
    const state = playing();

    const result = applyMessage(state, snapshot({ gameId: 'other', seq: 99 }), NOW);

    expect(result.state).toBe(state);
    expect(result.needsSync).toBe(false);
  });
});

describe('ACTION의 번호 규칙', () => {
  it('다음 번호의 ACTION을 적용한다', () => {
    const state = playing({ seq: 5 });
    const moved: GameEventMessage = {
      type: 'MOVED',
      seat: 0,
      step: step({}),
      turn: idle,
    };

    const result = applyMessage(state, action(6, [moved]), NOW);

    expect(result.needsSync).toBe(false);
    expect(result.state.seq).toBe(6);
    expect(result.state.sides[0][0]).toEqual({ id: 0, state: 'ON_BOARD', node: 1 });
    expect(result.state.lastAction).toMatchObject({ seq: 6, auto: false });
  });

  it('이미 본 번호의 ACTION은 무시한다(재접속 뒤 중복)', () => {
    const state = playing({ seq: 5 });

    const same = applyMessage(state, action(5, []), NOW);
    const older = applyMessage(state, action(2, []), NOW);

    expect(same.state).toBe(state);
    expect(same.needsSync).toBe(false);
    expect(older.state).toBe(state);
    expect(older.needsSync).toBe(false);
  });

  it('번호가 건너뛰면 적용하지 않고 needsSync를 켠다', () => {
    const state = playing({ seq: 5 });

    const result = applyMessage(state, action(7, []), NOW);

    expect(result.state).toBe(state);
    expect(result.needsSync).toBe(true);
  });
});

describe('스냅샷보다 앞선 ACTION', () => {
  it('스냅샷을 기다리는 동안 본 ACTION보다 오래된 스냅샷이면 다시 맞춰야 한다고 알린다', () => {
    const waiting = initialGameState('g1');

    const heard = applyMessage(waiting, action(6, []), NOW);
    expect(heard.state.phase).toBe('syncing');
    expect(heard.state.seq).toBe(-1);

    const stale = applyMessage(heard.state, snapshot({ seq: 5 }), NOW);
    expect(stale.state.seq).toBe(5);
    expect(stale.needsSync).toBe(true);

    const fresh = applyMessage(stale.state, snapshot({ seq: 6 }), NOW);
    expect(fresh.state.seq).toBe(6);
    expect(fresh.needsSync).toBe(false);
  });

  it('스냅샷을 기다리는 동안 ACTION이 없었으면 스냅샷만으로 충분하다', () => {
    const result = applyMessage(initialGameState('g1'), snapshot({ seq: 5 }), NOW);

    expect(result.needsSync).toBe(false);
  });
});

describe('이벤트 적용', () => {
  it('던지면 turn이 바뀐다', () => {
    const state = playing({ seq: 5 });
    const turn: TurnInfo = { pending: ['YUT'], throwsLeft: 1, bonusThrows: 0 };

    const { state: next } = applyMessage(
      state,
      action(6, [{ type: 'THROWN', seat: 0, result: 'YUT', turn }]),
      NOW,
    );

    expect(next.turn).toEqual(turn);
  });

  it('날기는 FINISHED, 빽도로 대기 복귀는 WAITING이 된다', () => {
    const onBoard = fresh();
    onBoard[0] = { id: 0, state: 'ON_BOARD', node: 19 };
    onBoard[1] = { id: 1, state: 'ON_BOARD', node: 1 };
    const state = playing({ seq: 5, sides: [onBoard, fresh()] });

    const flew = applyMessage(
      state,
      action(6, [
        {
          type: 'MOVED',
          seat: 0,
          step: step({ pieceIds: [0], from: 19, path: [], to: null, finished: true }),
          turn: idle,
        },
      ]),
      NOW,
    ).state;
    const back = applyMessage(
      flew,
      action(7, [
        {
          type: 'MOVED',
          seat: 0,
          step: step({
            pieceIds: [1],
            result: 'BACK_DO',
            from: 1,
            path: [0],
            to: null,
            returnedToWaiting: true,
          }),
          turn: idle,
        },
      ]),
      NOW,
    ).state;

    expect(back.sides[0][0]).toEqual({ id: 0, state: 'FINISHED', node: null });
    expect(back.sides[0][1]).toEqual({ id: 1, state: 'WAITING', node: null });
  });

  it('잡기는 상대 말을 WAITING으로 돌린다', () => {
    const mine = fresh();
    mine[0] = { id: 0, state: 'ON_BOARD', node: 2 };
    const theirs = fresh();
    theirs[2] = { id: 2, state: 'ON_BOARD', node: 3 };
    theirs[3] = { id: 3, state: 'ON_BOARD', node: 3 };
    const state = playing({ seq: 5, sides: [mine, theirs] });

    const { state: next } = applyMessage(
      state,
      action(6, [
        {
          type: 'MOVED',
          seat: 0,
          step: step({ from: 2, path: [3], to: 3 }),
          turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
        },
        { type: 'CAPTURED', seat: 0, capturedSeat: 1, pieceIds: [2, 3], node: 3 },
      ]),
      NOW,
    );

    expect(next.sides[0][0].node).toBe(3);
    expect(next.sides[1][2]).toEqual({ id: 2, state: 'WAITING', node: null });
    expect(next.sides[1][3]).toEqual({ id: 3, state: 'WAITING', node: null });
    expect(next.turn.throwsLeft).toBe(1);
  });

  it('업힌 말은 함께 움직인다', () => {
    const mine = fresh();
    mine[0] = { id: 0, state: 'ON_BOARD', node: 4 };
    mine[1] = { id: 1, state: 'ON_BOARD', node: 4 };
    const state = playing({ seq: 5, sides: [mine, fresh()] });

    const { state: next } = applyMessage(
      state,
      action(6, [
        {
          type: 'MOVED',
          seat: 0,
          step: step({ pieceIds: [0, 1], from: 4, path: [5], to: 5 }),
          turn: idle,
        },
      ]),
      NOW,
    );

    expect(next.sides[0][0].node).toBe(5);
    expect(next.sides[0][1].node).toBe(5);
  });

  it('TURN_CHANGED는 새 차례를 던지기 한 번으로 시작한다', () => {
    const state = playing({ seq: 5, currentSeat: 0 });

    const { state: next } = applyMessage(
      state,
      action(6, [{ type: 'TURN_CHANGED', seat: 1 }]),
      NOW,
    );

    expect(next.currentSeat).toBe(1);
    expect(next.turn).toEqual({ pending: [], throwsLeft: 1, bonusThrows: 0 });
  });

  it('GAME_OVER는 over로 만들고 마감을 지운다', () => {
    const state = playing({ seq: 5 });

    const { state: next } = applyMessage(
      state,
      action(6, [{ type: 'GAME_OVER', winnerSeat: 1, reason: 'IDLE_FORFEIT' }], {
        deadline: null,
      }),
      NOW,
    );

    expect(next).toMatchObject({
      phase: 'over',
      winnerSeat: 1,
      endReason: 'IDLE_FORFEIT',
      deadline: null,
      turn: idle,
    });
  });
});

describe('시간', () => {
  it('deadline과 서버 시계 차이를 반영해 남은 시간을 계산한다', () => {
    const state = playing({ seq: 5 });
    // 서버 시계가 내 시계보다 2000ms 앞서 있다.
    const { state: next } = applyMessage(
      state,
      action(6, [], { serverTime: NOW + 2000, deadline: NOW + 2000 + 20_000 }),
      NOW,
    );

    expect(remainingMs(next, NOW)).toBe(20_000);
    expect(remainingMs(next, NOW + 5000)).toBe(15_000);
    expect(remainingMs(next, NOW + 99_000)).toBe(0);
  });

  it('마감이 없으면 남은 시간은 null', () => {
    expect(remainingMs(playing({ deadline: null }), NOW)).toBeNull();
  });
});

describe('접속과 이모티콘', () => {
  it('PRESENCE는 연결 끊김과 기권 마감을 기록한다', () => {
    const state = playing();

    const dropped = applyMessage(
      state,
      { type: 'PRESENCE', gameId: 'g1', seat: 1, connected: false, graceDeadline: NOW + 60_000 },
      NOW,
    ).state;
    const back = applyMessage(
      dropped,
      { type: 'PRESENCE', gameId: 'g1', seat: 1, connected: true, graceDeadline: null },
      NOW,
    ).state;

    expect(dropped.connected).toEqual([true, false]);
    expect(dropped.graceDeadlines).toEqual([null, NOW + 60_000]);
    expect(back.connected).toEqual([true, true]);
    expect(back.graceDeadlines).toEqual([null, null]);
  });

  it('스냅샷 전의 PRESENCE는 버린다', () => {
    const before = initialGameState('g1');

    const result = applyMessage(
      before,
      { type: 'PRESENCE', gameId: 'g1', seat: 1, connected: false, graceDeadline: 5 },
      NOW,
    );

    expect(result.state).toBe(before);
  });

  it('EMOTED는 seq와 상관없이 그 자리에 기록한다', () => {
    const state = playing({ seq: 5 });

    const { state: next, needsSync } = applyMessage(
      state,
      { type: 'EMOTED', gameId: 'g1', seat: 1, emote: 'GG' },
      NOW,
    );

    expect(next.emotes[1]).toEqual({ emote: 'GG', receivedAt: NOW });
    expect(next.emotes[0]).toBeNull();
    expect(next.seq).toBe(5);
    expect(needsSync).toBe(false);
  });

  it('같은 자리는 나중 것으로 덮어쓰고, 다른 자리 칸은 그대로 둔다', () => {
    let state = playing({ seq: 5 });
    const receive = (seat: number, emote: 'GG' | 'NICE' | 'WOW', at: number) => {
      state = applyMessage(state, { type: 'EMOTED', gameId: 'g1', seat, emote }, at).state;
    };

    receive(0, 'NICE', NOW);
    receive(1, 'GG', NOW + 500);
    receive(1, 'WOW', NOW + 900);

    expect(state.emotes[0]).toEqual({ emote: 'NICE', receivedAt: NOW });
    expect(state.emotes[1]).toEqual({ emote: 'WOW', receivedAt: NOW + 900 });
  });

  it.each([2, -1, 1.5])('범위 밖 자리(%s)의 이모티콘은 상태를 바꾸지 않는다', (seat) => {
    const state = playing({ seq: 5 });

    const { state: next } = applyMessage(
      state,
      { type: 'EMOTED', gameId: 'g1', seat, emote: 'GG' },
      NOW,
    );

    expect(next).toBe(state);
  });

  it('처음엔 모두 비어 있고, 스냅샷을 받아도 받은 이모티콘은 유지된다', () => {
    expect(initialGameState('g1').emotes).toEqual([null, null]);
    const withEmote = applyMessage(
      playing({ seq: 5 }),
      { type: 'EMOTED', gameId: 'g1', seat: 0, emote: 'NICE' },
      NOW,
    ).state;

    const { state: next } = applyMessage(withEmote, snapshot({ seq: 6 }), NOW + 10);

    expect(next.emotes[0]).toEqual({ emote: 'NICE', receivedAt: NOW });
  });
});

describe('학년', () => {
  it('학년은 날아간 말 수에 1을 더하고 4에서 멈춘다', () => {
    const grades = [0, 1, 3, 4].map((count) => {
      const mine = fresh().map((piece, index) =>
        index < count ? { ...piece, state: 'FINISHED' as const } : piece,
      );
      const state = playing({ sides: [mine, fresh()] });
      return [finishedCount(state, 0), gradeOf(state, 0)];
    });

    expect(grades).toEqual([
      [0, 1],
      [1, 2],
      [3, 4],
      [4, 4],
    ]);
  });
});
