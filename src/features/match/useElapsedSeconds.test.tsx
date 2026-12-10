import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatClock, useElapsedSeconds } from './useElapsedSeconds';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(100_000);
});
afterEach(() => vi.useRealTimers());

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [12, '0:12'],
    [60, '1:00'],
    [581, '9:41'],
    [3600, '60:00'],
  ])('%i초는 %s', (seconds, text) => {
    expect(formatClock(seconds)).toBe(text);
  });
});

describe('useElapsedSeconds', () => {
  it('시작 시각부터 지난 초를 돌려주고 시간이 가면 늘어난다', () => {
    const { result } = renderHook(() => useElapsedSeconds(100_000 - 12_000));
    expect(result.current).toBe(12);

    act(() => void vi.advanceTimersByTime(3000));

    expect(result.current).toBe(15);
  });

  it('초가 바뀔 때만 다시 그린다', () => {
    let renders = 0;
    renderHook(() => {
      renders += 1;
      return useElapsedSeconds(100_000);
    });
    const first = renders;

    // 틱마다 따로 반영되도록 act를 나눠 부른다(한 act 안에서는 갱신이 하나로 합쳐진다).
    for (let tick = 0; tick < 4; tick += 1) {
      act(() => void vi.advanceTimersByTime(250));
    }

    // 250ms 간격이어도 1초 동안 다시 그리는 것은 한 번이다.
    expect(renders - first).toBe(1);
  });

  it('미래의 시작 시각(시계 어긋남)은 0초로 본다', () => {
    const { result } = renderHook(() => useElapsedSeconds(105_000));
    expect(result.current).toBe(0);
  });
});
