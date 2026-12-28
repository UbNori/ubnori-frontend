import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from '../reducer';
import { STAMP_MS, useCaptureStamp } from './useCaptureStamp';

type Last = GameState['lastAction'];

const captured = (seq: number, node = 7): Last => ({
  seq,
  auto: false,
  events: [{ type: 'CAPTURED', seat: 0, capturedSeat: 1, pieceIds: [0, 2], node }],
});
const thrown = (seq: number): Last => ({
  seq,
  auto: false,
  events: [
    {
      type: 'THROWN',
      seat: 0,
      result: 'GAE',
      turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
    },
  ],
});

interface Props {
  seq: number;
  last: Last;
  movingSeq: number | null;
}

const setup = () =>
  renderHook((props: Props) => useCaptureStamp(props.seq, props.last, props.movingSeq), {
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

describe('useCaptureStamp', () => {
  it('도착한 뒤에 잡힌 편·개수·칸이 나오고 1.2초 뒤 사라진다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: captured(6), movingSeq: 6 });
    expect(result.current).toBeNull();

    rerender({ seq: 6, last: captured(6), movingSeq: null });
    expect(result.current).toEqual({ key: 6, seat: 1, count: 2, node: 7 });

    advance(STAMP_MS - 1);
    expect(result.current).not.toBeNull();
    advance(1);
    expect(result.current).toBeNull();
  });

  it('첫 렌더와 건너뛴 번호에는 뜨지 않는다', () => {
    const first = renderHook(() => useCaptureStamp(6, captured(6), null));
    expect(first.result.current).toBeNull();

    const { result, rerender } = setup();
    rerender({ seq: 9, last: captured(9), movingSeq: null });
    expect(result.current).toBeNull();
  });

  it('가려진 탭에서 잡히면 뜨지 않는다', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { result, rerender } = setup();
    rerender({ seq: 6, last: captured(6), movingSeq: null });
    rerender({ seq: 6, last: captured(6), movingSeq: null });
    expect(result.current).toBeNull();
  });

  it('잡기가 없는 행동은 도장을 두고, 새로 잡으면 바꿔서 다시 센다', () => {
    const { result, rerender } = setup();
    rerender({ seq: 6, last: captured(6), movingSeq: null });
    rerender({ seq: 6, last: captured(6), movingSeq: null });
    advance(1000);

    rerender({ seq: 7, last: thrown(7), movingSeq: null });
    expect(result.current?.key).toBe(6);

    rerender({ seq: 8, last: captured(8, 3), movingSeq: null });
    rerender({ seq: 8, last: captured(8, 3), movingSeq: null });
    expect(result.current).toMatchObject({ key: 8, node: 3 });
    advance(STAMP_MS - 1);
    expect(result.current).not.toBeNull();
  });
});
