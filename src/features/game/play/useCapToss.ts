/** 학사모를 던지는 때. 졸업 완주로 끝난 행동의 `GAME_OVER`를, 마지막 말이 도착한 뒤에 잠깐 돌려준다(`useArrivalCue`). */
import type { GameEventMessage } from '../protocol';
import type { GameState } from '../reducer';
import { useArrivalCue } from './useArrivalCue';

/** 학사모를 보이는 시간(ms). */
export const TOSS_MS = 2000;

function readGraduation(events: GameEventMessage[]): { seat: number } | null {
  const event = events.find((item) => item.type === 'GAME_OVER');
  // 기권 승은 졸업이 아니다.
  return event?.reason === 'COMPLETED' ? { seat: event.winnerSeat } : null;
}

/** `key`는 행동 번호, `seat`는 졸업한(이긴) 자리. */
export function useCapToss(
  seq: number,
  lastAction: GameState['lastAction'],
  movingSeq: number | null,
): { key: number; seat: number } | null {
  return useArrivalCue(seq, lastAction, movingSeq, TOSS_MS, readGraduation);
}
