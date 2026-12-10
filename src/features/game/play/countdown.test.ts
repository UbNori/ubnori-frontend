import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { remainingSeconds, useRemainingSeconds } from './countdown';

describe('remainingSeconds', () => {
  it('마감이 없으면 null이다', () => {
    expect(remainingSeconds(null, 0, 1_000)).toBeNull();
  });

  it('남은 시간을 초 단위로 올림한다', () => {
    expect(remainingSeconds(5_200, 0, 1_000)).toBe(5);
    expect(remainingSeconds(5_000, 0, 1_000)).toBe(4);
  });

  it('마감이 지났거나 정확히 마감 시각이면 0이다', () => {
    expect(remainingSeconds(1_000, 0, 5_000)).toBe(0);
    expect(remainingSeconds(5_000, 0, 5_000)).toBe(0);
  });

  it('서버 시계가 앞서거나 뒤서도 서버 시각 기준으로 계산한다', () => {
    // 서버가 내 시계보다 2분 앞서 있으면 서버의 지금은 내 지금 + 120초다.
    expect(remainingSeconds(130_000, 120_000, 0)).toBe(10);
    expect(remainingSeconds(130_000, -120_000, 240_000)).toBe(10);
  });
});

describe('useRemainingSeconds', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('시간이 지나면 줄고, 마감을 넘으면 0에서 멈춘다', () => {
    const { result } = renderHook(() => useRemainingSeconds(10_000, 0));
    expect(result.current).toBe(10);

    act(() => void vi.advanceTimersByTime(1_000));
    expect(result.current).toBe(9);

    act(() => void vi.advanceTimersByTime(20_000));
    expect(result.current).toBe(0);
  });

  it('값이 바뀌지 않으면 다시 그리지 않는다', () => {
    let renders = 0;
    renderHook(() => {
      renders += 1;
      return useRemainingSeconds(10_000, 0);
    });
    const before = renders;

    // 250ms마다 계산하지만 초 단위 값은 1초 가까이 같다. 틱마다 따로 반영되도록 act를 나눠 부른다.
    for (let i = 0; i < 3; i += 1) {
      act(() => void vi.advanceTimersByTime(250));
    }

    expect(renders).toBe(before);
  });

  it('마감이 없으면 null이고 타이머를 만들지 않는다', () => {
    const { result } = renderHook(() => useRemainingSeconds(null, 0));

    expect(result.current).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('언마운트하면 타이머를 지운다', () => {
    const { unmount } = renderHook(() => useRemainingSeconds(10_000, 0));
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('마감이 바뀌면 새 값으로 바로 다시 계산한다', () => {
    const { result, rerender } = renderHook(({ deadline }) => useRemainingSeconds(deadline, 0), {
      initialProps: { deadline: 10_000 as number | null },
    });

    rerender({ deadline: 30_000 });
    expect(result.current).toBe(30);

    rerender({ deadline: null });
    expect(result.current).toBeNull();
  });
});
