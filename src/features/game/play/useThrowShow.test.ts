import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { YutResult } from '../protocol';
import type { GameState } from '../reducer';
import { HOLD_MS, READ_MS, ROLL_MS, useThrowShow } from './useThrowShow';

type Last = GameState['lastAction'];

const thrown = (
  seq: number,
  seat: number,
  result: YutResult,
  pending: YutResult[] = [result],
): Last => ({
  seq,
  auto: false,
  events: [{ type: 'THROWN', seat, result, turn: { pending, throwsLeft: 0, bonusThrows: 0 } }],
});

const moved = (seq: number): Last => ({
  seq,
  auto: false,
  events: [
    {
      type: 'MOVED',
      seat: 0,
      step: {
        pieceIds: [0],
        result: 'GAE',
        from: 0,
        path: [1, 2],
        to: 2,
        finished: false,
        returnedToWaiting: false,
        stackedWith: [],
      },
      turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
    },
  ],
});

const setup = (seq = 5, last: Last = null, wrapper?: typeof StrictMode, mySeat = 0) =>
  renderHook((props: { seq: number; last: Last }) => useThrowShow(props.seq, props.last, mySeat), {
    initialProps: { seq, last },
    wrapper,
  });

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useThrowShow', () => {
  it.each([
    ['보통', undefined],
    ['StrictMode', StrictMode],
  ])('THROWN이 오면 0.6초 구르고 1.2초 보인 뒤 사라진다 (%s)', (_, wrapper) => {
    const { result, rerender } = setup(5, null, wrapper);
    expect(result.current).toEqual({ show: null, rolling: false, reading: false });

    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });

    expect(result.current.rolling).toBe(true);
    expect(result.current.reading).toBe(true);
    expect(result.current.show).toMatchObject({
      key: 6,
      seat: 0,
      result: 'GAE',
      unusable: false,
    });
    expect(result.current.show?.faces.filter(Boolean)).toHaveLength(2);
    advance(ROLL_MS - 1);
    expect(result.current.rolling).toBe(true);
    advance(1);
    expect(result.current.rolling).toBe(false);
    // 멈춘 뒤 잠깐은 결과를 읽을 시간이다.
    advance(READ_MS - 1);
    expect(result.current.reading).toBe(true);
    advance(1);
    expect(result.current.reading).toBe(false);
    expect(result.current.show).not.toBeNull();
    advance(HOLD_MS - READ_MS);
    expect(result.current.show).toBeNull();
  });

  it('pending에 없는 결과는 쓸 수 없음으로 표시한다', () => {
    const { result, rerender } = setup();

    rerender({ seq: 6, last: thrown(6, 1, 'BACK_DO', []) });

    expect(result.current.show?.unusable).toBe(true);
  });

  it('첫 렌더·건너뛴 번호·스냅샷(옛 lastAction)은 연출하지 않는다', () => {
    const { result, rerender } = setup(5, thrown(5, 0, 'GAE'));
    expect(result.current.show).toBeNull();

    rerender({ seq: 8, last: thrown(8, 0, 'GAE') });
    expect(result.current.show).toBeNull();

    rerender({ seq: 9, last: thrown(8, 0, 'GAE') });
    expect(result.current.show).toBeNull();
  });

  it('화면이 가려져 있으면 연출하지 않는다', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { result, rerender } = setup();

    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });

    expect(result.current).toEqual({ show: null, rolling: false, reading: false });
  });

  it('동작 줄이기면 굴리지 않고 바로 보인다', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { result, rerender } = setup();

    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });

    expect(result.current.rolling).toBe(false);
    expect(result.current.reading).toBe(true);
    expect(result.current.show).not.toBeNull();
    advance(READ_MS);
    expect(result.current.reading).toBe(false);
    advance(HOLD_MS - READ_MS);
    expect(result.current.show).toBeNull();
  });

  it('연달아 던지면 새 연출로 바뀌고 다시 0.6초 구른다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: thrown(6, 0, 'YUT') });
    advance(ROLL_MS);
    advance(500);

    rerender({ seq: 7, last: thrown(7, 0, 'DO', ['YUT', 'DO']) });

    expect(result.current.rolling).toBe(true);
    expect(result.current.show?.key).toBe(7);
    advance(ROLL_MS - 1);
    expect(result.current.rolling).toBe(true);
    advance(1);
    expect(result.current.rolling).toBe(false);
    advance(HOLD_MS - 1);
    expect(result.current.show?.key).toBe(7);
  });

  it('내 말이 움직이면 바로 치운다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });

    rerender({ seq: 7, last: moved(7) });

    expect(result.current).toEqual({ show: null, rolling: false, reading: false });
  });

  // 상대의 화면 설정(가려진 탭, 동작 줄이기)에 따라 이동이 곧바로 따라올 수 있다. 그래도 상대 결과는 보여야 한다.
  it('상대 말이 바로 움직여도 상대 결과는 멈추고 읽을 시간까지 남긴다', () => {
    const { result, rerender } = setup(5, null, undefined, 1);
    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });
    advance(10);

    rerender({ seq: 7, last: moved(7) });

    expect(result.current.show?.key).toBe(6);
    expect(result.current.rolling).toBe(true);
    advance(ROLL_MS - 10);
    expect(result.current.rolling).toBe(false);
    advance(READ_MS - 1);
    expect(result.current.show).not.toBeNull();
    advance(1);
    expect(result.current.show).toBeNull();
  });

  it('읽을 시간이 지난 뒤의 상대 이동은 바로 치운다', () => {
    const { result, rerender } = setup(5, null, undefined, 1);
    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });
    advance(ROLL_MS);
    advance(READ_MS);

    rerender({ seq: 7, last: moved(7) });

    expect(result.current.show).toBeNull();
  });

  it('상대 결과를 남겨 둔 중에도 스냅샷이 오면 치운다', () => {
    const { result, rerender } = setup(5, null, undefined, 1);
    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });
    rerender({ seq: 7, last: moved(7) });

    rerender({ seq: 10, last: moved(7) });

    expect(result.current).toEqual({ show: null, rolling: false, reading: false });
  });

  it('같은 번호의 갱신은 타이머를 다시 시작하지 않는다', () => {
    const { result, rerender } = setup();
    const last = thrown(6, 0, 'GAE');
    rerender({ seq: 6, last });
    advance(400);

    rerender({ seq: 6, last });
    advance(ROLL_MS - 400);

    expect(result.current.rolling).toBe(false);
  });

  it('화면을 떠나면 타이머가 남지 않는다', () => {
    const { rerender, unmount } = setup();
    rerender({ seq: 6, last: thrown(6, 0, 'GAE') });

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
