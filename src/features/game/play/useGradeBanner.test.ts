import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '../reducer';
import { BANNER_MS, useGradeBanner } from './useGradeBanner';

type Last = GameState['lastAction'];
type Events = NonNullable<Last>['events'];

const graded = (seq: number, seat: number, ...counts: number[]): Last => ({
  seq,
  auto: false,
  events: counts.map((finishedCount): Events[number] => ({
    type: 'GRADE_UP',
    seat,
    finishedCount,
    grade: Math.min(finishedCount + 1, 4),
    graduated: finishedCount === 4,
  })),
});
const other = (seq: number, type: 'THROWN' | 'MOVED'): Last => {
  const turn = { pending: [], throwsLeft: 1, bonusThrows: 0 };
  const event: Events[number] =
    type === 'THROWN'
      ? { type, seat: 1, result: 'GAE', turn }
      : {
          type,
          seat: 1,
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
          turn,
        };
  return { seq, auto: false, events: [event] };
};

interface Props {
  seq: number;
  last: Last;
  movingSeq: number | null;
}

const setup = (wrapper?: typeof StrictMode) =>
  renderHook((props: Props) => useGradeBanner(props.seq, props.last, props.movingSeq), {
    initialProps: { seq: 5, last: null, movingSeq: null } as Props,
    wrapper,
  });
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useGradeBanner', () => {
  it.each([
    ['보통', undefined],
    ['StrictMode', StrictMode],
  ])('이동이 끝난 뒤에 뜨고 1.5초 뒤 사라진다 (%s)', (_, wrapper) => {
    const { result, rerender } = setup(wrapper);

    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: 6 });
    advance(BANNER_MS * 2);
    expect(result.current).toBeNull();

    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });
    expect(result.current).toEqual({ key: 6, seat: 0, finishedCount: 1 });
    advance(BANNER_MS - 1);
    expect(result.current).not.toBeNull();
    advance(1);
    expect(result.current).toBeNull();
  });

  it('이동 연출이 없으면 바로 뜬다', () => {
    const { result, rerender } = setup();

    rerender({ seq: 6, last: graded(6, 1, 2), movingSeq: null });

    expect(result.current).toEqual({ key: 6, seat: 1, finishedCount: 2 });
  });

  it('업힌 말이 함께 들어오면 마지막 학년 하나만 띄운다', () => {
    const { result, rerender } = setup();

    rerender({ seq: 6, last: graded(6, 0, 1, 2), movingSeq: null });

    expect(result.current?.finishedCount).toBe(2);
  });

  it('4번째 말은 띄우지 않는다', () => {
    const { result, rerender } = setup();

    rerender({ seq: 6, last: graded(6, 0, 3, 4), movingSeq: null });

    expect(result.current).toBeNull();
  });

  it('첫 렌더에 남아 있던 진급은 띄우지 않는다', () => {
    const { result } = renderHook(() => useGradeBanner(6, graded(6, 0, 1), null));

    expect(result.current).toBeNull();
  });

  it('가려진 탭에서 온 것은 띄우지 않는다', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { result, rerender } = setup();

    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });

    expect(result.current).toBeNull();
  });

  it('번호를 건너뛰면(스냅샷) 띄우지 않고, 떠 있던 것도 치운다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });

    rerender({ seq: 9, last: graded(6, 0, 1), movingSeq: null });

    expect(result.current).toBeNull();
  });

  it('던지기·이동이 와도 치우지 않고 1.5초를 채운다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });
    advance(500);

    rerender({ seq: 7, last: other(7, 'THROWN'), movingSeq: null });
    rerender({ seq: 8, last: other(8, 'MOVED'), movingSeq: 6 });

    expect(result.current?.key).toBe(6);
    advance(BANNER_MS - 500);
    expect(result.current).toBeNull();
  });

  it('도착하기 전에 다른 행동이 와도 잊지 않는다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: 6 });
    rerender({ seq: 7, last: other(7, 'THROWN'), movingSeq: 6 });

    rerender({ seq: 7, last: other(7, 'THROWN'), movingSeq: null });

    expect(result.current?.key).toBe(6);
  });

  it('뒤에 쌓인 이동이 걷기 시작하면, 앞 이동은 도착한 것이므로 띄운다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: 6 });
    rerender({ seq: 7, last: other(7, 'MOVED'), movingSeq: 6 });
    expect(result.current).toBeNull();

    rerender({ seq: 7, last: other(7, 'MOVED'), movingSeq: 7 });

    expect(result.current?.key).toBe(6);
  });

  it('앞서 쌓인 이동이 걷는 중이면 기다린다', () => {
    const { result, rerender } = setup();

    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: 5 });

    expect(result.current).toBeNull();
  });

  it('새 진급은 앞 배너를 바꾸고 1.5초를 새로 센다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });
    advance(1000);

    rerender({ seq: 7, last: graded(7, 1, 1), movingSeq: null });

    expect(result.current).toEqual({ key: 7, seat: 1, finishedCount: 1 });
    advance(BANNER_MS - 1);
    expect(result.current).not.toBeNull();
    advance(1);
    expect(result.current).toBeNull();
  });

  it('같은 번호의 갱신(이모티콘·접속)은 타이머를 다시 시작하지 않는다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });
    advance(1000);

    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });
    advance(BANNER_MS - 1000);

    expect(result.current).toBeNull();
  });

  it('화면을 떠나면 타이머가 남지 않는다', () => {
    const { rerender, unmount } = setup();
    rerender({ seq: 6, last: graded(6, 0, 1), movingSeq: null });

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
