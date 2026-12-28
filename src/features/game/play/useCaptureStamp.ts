/** 휴학 도장의 때. 말을 잡은 행동의 `CAPTURED`를, 잡는 말이 도착한 뒤에 잠깐 보인다(`useArrivalCue`). */
import type { GameEventMessage } from '../protocol';
import type { GameState } from '../reducer';
import { useArrivalCue } from './useArrivalCue';

/** 도장을 보이는 시간(ms). */
export const STAMP_MS = 1200;

export interface CaptureStamp {
  /** 잡기마다 다르다(행동 번호). */
  key: number;
  /** 잡힌 편. */
  seat: number;
  /** 잡힌 말의 수. */
  count: number;
  node: number;
}

function readCapture(events: GameEventMessage[]): Omit<CaptureStamp, 'key'> | null {
  const event = events.find((item) => item.type === 'CAPTURED');
  return event
    ? { seat: event.capturedSeat, count: event.pieceIds.length, node: event.node }
    : null;
}

export function useCaptureStamp(
  seq: number,
  lastAction: GameState['lastAction'],
  movingSeq: number | null,
): CaptureStamp | null {
  return useArrivalCue(seq, lastAction, movingSeq, STAMP_MS, readCapture);
}
