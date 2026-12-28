import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EndReason } from '../protocol';
import type { GameState } from '../reducer';
import { TOSS_MS, useCapToss } from './useCapToss';

type Last = GameState['lastAction'];

const over = (seq: number, reason: EndReason = 'COMPLETED'): Last => ({
  seq,
  auto: false,
  events: [{ type: 'GAME_OVER', winnerSeat: 1, reason }],
});

interface Props {
  seq: number;
  last: Last;
  movingSeq: number | null;
}

const setup = () =>
  renderHook((props: Props) => useCapToss(props.seq, props.last, props.movingSeq), {
    initialProps: { seq: 5, last: null, movingSeq: null } as Props,
  });
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('useCapToss', () => {
  it('마지막 말이 도착한 뒤에 이긴 자리가 나오고 2초 뒤 사라진다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: over(6), movingSeq: 6 });
    expect(result.current).toBeNull();

    rerender({ seq: 6, last: over(6), movingSeq: null });
    expect(result.current).toEqual({ key: 6, seat: 1 });

    advance(TOSS_MS - 1);
    expect(result.current).not.toBeNull();
    advance(1);
    expect(result.current).toBeNull();
  });

  it.each(['IDLE_FORFEIT', 'ABSENT_FORFEIT'] as const)('기권(%s)에는 없다', (reason) => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: over(6, reason), movingSeq: null });
    rerender({ seq: 6, last: over(6, reason), movingSeq: null });

    expect(result.current).toBeNull();
  });

  it('끝난 판을 처음 그리거나 번호를 건너뛰어 받으면 없다', () => {
    const first = renderHook(() => useCapToss(6, over(6), null));
    expect(first.result.current).toBeNull();

    const { result, rerender } = setup();
    rerender({ seq: 9, last: over(9), movingSeq: null });
    expect(result.current).toBeNull();
  });

  it('던지는 중에 화면을 떠나면 타이머가 남지 않는다', () => {
    const { rerender, unmount } = setup();
    rerender({ seq: 6, last: over(6), movingSeq: null });
    rerender({ seq: 6, last: over(6), movingSeq: null });
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
