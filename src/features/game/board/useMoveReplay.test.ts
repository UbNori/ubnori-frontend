import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameEventMessage, MoveStep, PieceInfo } from '../protocol';
import type { GameState } from '../reducer';
import { pickTargets, routeOf, STEP_MS, useMoveReplay } from './useMoveReplay';

const on = (id: number, node: number): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const finished = (id: number): PieceInfo => ({ id, state: 'FINISHED', node: null });
const start = () => [0, 1, 2, 3].map(waiting);
/** 한 편의 말 4개: 앞의 말만 주면 나머지는 입학 대기다. */
const side = (...pieces: PieceInfo[]) =>
  start().map((piece) => pieces.find((p) => p.id === piece.id) ?? piece);

function step(pieceIds: number[], from: number, path: number[], over: Partial<MoveStep> = {}) {
  return {
    pieceIds,
    result: 'GAE',
    from,
    path,
    to: path.at(-1) ?? null,
    finished: false,
    returnedToWaiting: false,
    stackedWith: [],
    ...over,
  } as MoveStep;
}

interface Props {
  sides: PieceInfo[][];
  seq: number;
  lastAction: GameState['lastAction'];
}

function action(seq: number, ...events: GameEventMessage[]): GameState['lastAction'] {
  return { seq, auto: false, events };
}

function moved(seq: number, seat: number, s: MoveStep): GameState['lastAction'] {
  return action(seq, {
    type: 'MOVED',
    seat,
    step: s,
    turn: { pending: [], throwsLeft: 0, bonusThrows: 0 },
  });
}

function replay(initial: Props, strict = false) {
  return renderHook(({ sides, seq, lastAction }: Props) => useMoveReplay(sides, seq, lastAction), {
    initialProps: initial,
    ...(strict ? { wrapper: StrictMode } : {}),
  });
}

const tick = () => act(() => vi.advanceTimersByTime(STEP_MS));

/** 내 말 0이 3에 있다가 5로 간 상황. */
const BEFORE: PieceInfo[][] = [side(on(0, 3)), start()];
const AFTER: PieceInfo[][] = [side(on(0, 5)), start()];
const initial: Props = { sides: BEFORE, seq: 5, lastAction: null };
const step35 = () => step([0], 3, [4, 5]);
const next: Props = { sides: AFTER, seq: 6, lastAction: moved(6, 0, step35()) };

const has = (pieces: PieceInfo[], id: number) => pieces.some((p) => p.id === id);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('routeOf', () => {
  it('지나는 칸은 출발 칸, 길, (날기면) 참먹이 순서다', () => {
    expect(routeOf(step([0], 0, [1, 2, 3]))).toEqual([0, 1, 2, 3]);
    expect(routeOf(step([0], 19, [], { finished: true }))).toEqual([19, 0]);
    expect(routeOf(step([0], 17, [18, 19], { finished: true }))).toEqual([17, 18, 19, 0]);
    expect(routeOf(step([0], 1, [0], { returnedToWaiting: true, to: null }))).toEqual([1, 0]);
  });
});

describe('useMoveReplay', () => {
  it('다음 번호의 이동은 칸을 하나씩 밟고 끝나면 최신 배치가 된다', () => {
    const { result, rerender } = replay(initial);
    expect(result.current).toEqual({ sides: BEFORE, moving: null });

    rerender(next);

    expect(result.current.moving).toMatchObject({ seat: 0, pieceIds: [0], node: 3 });
    expect(has(result.current.sides[0], 0)).toBe(false);
    tick();
    expect(result.current.moving?.node).toBe(4);
    tick();
    expect(result.current.moving?.node).toBe(5);
    tick();
    expect(result.current.moving).toBeNull();
    expect(result.current.sides).toBe(AFTER);
  });

  it('잡히는 말은 도착할 때까지 제자리에 있다', () => {
    const before = [side(on(0, 5)), side(on(0, 4))];
    const after = [side(), side(on(0, 5))];
    const { result, rerender } = replay({ sides: before, seq: 5, lastAction: null });

    rerender({ sides: after, seq: 6, lastAction: moved(6, 1, step([0], 4, [5])) });

    expect(result.current.sides[0][0]).toEqual(on(0, 5));
    tick();
    tick();
    expect(result.current.sides[0][0]).toEqual(waiting(0));
  });

  it('업힌 묶음이 날면 함께 참먹이까지 간 뒤 졸업 수가 는다', () => {
    const before = [side(on(0, 19), on(1, 19)), start()];
    const after = [side(finished(0), finished(1)), start()];
    const { result, rerender } = replay({ sides: before, seq: 5, lastAction: null });

    rerender({
      sides: after,
      seq: 6,
      lastAction: moved(6, 0, step([0, 1], 19, [], { finished: true })),
    });

    expect(result.current.moving).toMatchObject({ pieceIds: [0, 1], node: 19 });
    expect(has(result.current.sides[0], 0)).toBe(false);
    expect(has(result.current.sides[0], 1)).toBe(false);
    tick();
    expect(result.current.moving?.node).toBe(0);
    tick();
    expect(result.current.sides[0].slice(0, 2)).toEqual([finished(0), finished(1)]);
  });

  it('이동이 아닌 다음 행동은 재생을 끊지 않는다', () => {
    const { result, rerender } = replay(initial);
    rerender(next);
    tick();

    rerender({
      sides: AFTER,
      seq: 7,
      lastAction: action(7, {
        type: 'THROWN',
        seat: 0,
        result: 'DO',
        turn: { pending: ['DO'], throwsLeft: 0, bonusThrows: 0 },
      }),
    });

    expect(result.current.moving?.node).toBe(4);
    tick();
    expect(result.current.moving?.node).toBe(5);
    tick();
    expect(result.current.moving).toBeNull();
  });

  it('연달은 이동은 차례대로 보인다', () => {
    const before = [side(on(0, 3), on(1, 11)), start()];
    const middle = [side(on(0, 5), on(1, 11)), start()];
    const after = [side(on(0, 5), on(1, 12)), start()];
    const { result, rerender } = replay({ sides: before, seq: 5, lastAction: null });
    rerender({ sides: middle, seq: 6, lastAction: moved(6, 0, step35()) });
    const firstKey = result.current.moving?.key;

    rerender({ sides: after, seq: 7, lastAction: moved(7, 0, step([1], 11, [12])) });

    expect(result.current.moving).toMatchObject({ pieceIds: [0], node: 3 });
    tick();
    tick();
    tick();
    expect(result.current.moving).toMatchObject({ pieceIds: [1], node: 11 });
    expect(result.current.moving?.key).not.toBe(firstKey);
    expect(result.current.sides[0][0]).toEqual(on(0, 5));
    expect(has(result.current.sides[0], 1)).toBe(false);
    tick();
    tick();
    expect(result.current.moving).toBeNull();
    expect(result.current.sides).toBe(after);
  });

  it('첫 렌더의 lastAction은 재생하지 않는다', () => {
    const { result } = replay(next);

    expect(result.current).toEqual({ sides: AFTER, moving: null });
  });

  it('번호가 건너뛰면 바로 최신이다', () => {
    const { result, rerender } = replay(initial);

    rerender({ sides: AFTER, seq: 8, lastAction: moved(8, 0, step35()) });

    expect(result.current).toEqual({ sides: AFTER, moving: null });
  });

  it('재생 중 스냅샷이 오면 남은 것을 버린다', () => {
    const { result, rerender } = replay(initial);
    rerender(next);
    const snapshot = [side(on(0, 8)), start()];

    rerender({ sides: snapshot, seq: 7, lastAction: next.lastAction });

    expect(result.current).toEqual({ sides: snapshot, moving: null });
  });

  it('동작 줄이기면 바로 도착한다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result, rerender } = replay(initial);

    rerender(next);

    expect(result.current).toEqual({ sides: AFTER, moving: null });
  });

  it('화면이 가려져 있으면 바로 도착한다', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { result, rerender } = replay(initial);

    rerender(next);

    expect(result.current).toEqual({ sides: AFTER, moving: null });
  });

  it('밀린 이동이 3개를 넘으면 최신으로 건너뛴다', () => {
    const { result, rerender } = replay(initial);
    const push = (seq: number) =>
      rerender({ sides: AFTER, seq, lastAction: moved(seq, 0, step35()) });

    push(6);
    push(7);
    push(8);
    expect(result.current.moving).not.toBeNull();
    push(9);

    expect(result.current).toEqual({ sides: AFTER, moving: null });
  });

  it('StrictMode에서도 한 칸씩 간다', () => {
    const { result, rerender } = replay(initial, true);

    rerender(next);

    tick();
    expect(result.current.moving?.node).toBe(4);
    tick();
    expect(result.current.moving?.node).toBe(5);
  });

  it('사라지면 타이머가 남지 않는다', () => {
    const { rerender, unmount } = replay(initial);
    rerender(next);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('pickTargets', () => {
  it('판 위의 말은 보이는 자리와 서버 자리가 같을 때만 누를 수 있다', () => {
    const shown = [on(0, 5), on(1, 8)];
    const real = [on(0, 9), on(1, 8)];

    expect([...pickTargets(shown, real, [0, 1])]).toEqual([[1, 1]]);
  });

  it('대기 말은 대기석에 보이는 말을 눌러 서버의 후보를 보낸다', () => {
    // 0번이 잡혀 돌아오는 중이라 화면에서는 아직 판 위에 있다.
    const captured = pickTargets([on(0, 5), waiting(1)], [waiting(0), waiting(1)], [0]);
    // 0번이 올라가는 연출이 아직 순서를 기다려 화면에서는 대기석에 있다.
    const entering = pickTargets([waiting(0), waiting(1)], [on(0, 3), waiting(1)], [1]);

    expect([...captured]).toEqual([[1, 0]]);
    expect([...entering]).toEqual([[0, 1]]);
  });

  it('대기석에 보이는 말이 없으면 대기 말은 누를 것이 없다', () => {
    expect([...pickTargets([on(0, 5)], [waiting(0)], [0])]).toEqual([]);
  });
});
