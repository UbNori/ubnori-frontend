import { describe, expect, it } from 'vitest';
import { createGameStore } from './gameStore';
import type { ActionMessage, SnapshotMessage } from './protocol';

const NOW = 1_000_000;

const pieces = () => [0, 1, 2, 3].map((id) => ({ id, state: 'WAITING' as const, node: null }));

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
    sides: [pieces(), pieces()],
    connected: [true, true],
    ...overrides,
  };
}

const action = (seq: number): ActionMessage => ({
  type: 'ACTION',
  gameId: 'g1',
  seq,
  deadline: NOW + 20_000,
  serverTime: NOW,
  auto: false,
  events: [],
});

describe('게임 스토어', () => {
  it('joinGame은 syncing 상태의 판을 만든다', () => {
    const store = createGameStore();

    store.getState().joinGame('g1');

    expect(store.getState().game).toMatchObject({ gameId: 'g1', phase: 'syncing', seq: -1 });
  });

  it('receive는 스냅샷을 판에 적용한다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');

    const needsSync = store.getState().receive(snapshot(), NOW);

    expect(needsSync).toBe(false);
    expect(store.getState().game).toMatchObject({ phase: 'playing', seq: 5, mySeat: 0 });
  });

  it('receive는 다른 판의 메시지를 무시한다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');

    store.getState().receive(snapshot({ gameId: 'other' }), NOW);

    expect(store.getState().game?.phase).toBe('syncing');
  });

  it('들어간 판이 없으면 receive는 아무것도 하지 않는다', () => {
    const store = createGameStore();

    expect(store.getState().receive(snapshot(), NOW)).toBe(false);
    expect(store.getState().game).toBeNull();
  });

  it('적용된 ACTION이 잠금(awaiting)을 푼다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');
    store.getState().receive(snapshot(), NOW);
    store.getState().setAwaiting('THROW');

    store.getState().receive(action(6), NOW);

    expect(store.getState().awaiting).toBeNull();
  });

  it('무시된 ACTION은 잠금을 풀지 않는다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');
    store.getState().receive(snapshot(), NOW);
    store.getState().setAwaiting('THROW');

    store.getState().receive(action(5), NOW);

    expect(store.getState().awaiting).toBe('THROW');
  });

  it('건너뜀이면 true를 돌려주고 잠금은 그대로다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');
    store.getState().receive(snapshot(), NOW);
    store.getState().setAwaiting('MOVE');

    expect(store.getState().receive(action(9), NOW)).toBe(true);
    expect(store.getState().awaiting).toBe('MOVE');
  });

  it('스냅샷도 잠금을 푼다(서버 기준으로 다시 맞췄으므로)', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');
    store.getState().receive(snapshot(), NOW);
    store.getState().setAwaiting('THROW');

    store.getState().receive(snapshot({ seq: 7 }), NOW);

    expect(store.getState().awaiting).toBeNull();
  });

  it('leaveGame은 판과 잠금과 gameError와 syncFailed를 비운다', () => {
    const store = createGameStore();
    store.getState().joinGame('g1');
    store.getState().setAwaiting('THROW');
    store.getState().setGameError('NOT_GAME_PLAYER');
    store.getState().setSyncFailed(true);

    store.getState().leaveGame();

    expect(store.getState()).toMatchObject({
      game: null,
      awaiting: null,
      gameError: null,
      syncFailed: false,
    });
  });

  it('reset은 모든 값을 처음으로 돌린다', () => {
    const store = createGameStore();
    store.getState().setConnection('closed', 'NO_SESSION');
    store.getState().joinGame('g1');

    store.getState().reset();

    expect(store.getState()).toMatchObject({
      connection: 'idle',
      closedReason: null,
      game: null,
      matchFound: null,
    });
  });

  it('setConnection은 닫힌 이유를 함께 기록하고 다른 상태에서는 지운다', () => {
    const store = createGameStore();

    store.getState().setConnection('closed', 'UNAUTHORIZED');
    expect(store.getState().closedReason).toBe('UNAUTHORIZED');

    store.getState().setConnection('connecting');
    expect(store.getState().closedReason).toBeNull();
  });
});
