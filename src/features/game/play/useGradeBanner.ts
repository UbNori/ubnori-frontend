/** 진급 배너의 때. 말이 들어온 행동의 `GRADE_UP`을, 그 말이 도착한 뒤에 잠깐 보인다(`useArrivalCue`). */
import type { GameEventMessage } from '../protocol';
import type { GameState } from '../reducer';
import { useArrivalCue } from './useArrivalCue';

/** 배너를 보이는 시간(ms). */
export const BANNER_MS = 1500;

export interface GradeBanner {
  /** 진급마다 다르다(행동 번호). */
  key: number;
  seat: number;
  /** 들어온 말 수(1~3). 네 번째는 판이 끝나 결과 화면이 뜬다. */
  finishedCount: number;
}

function readGrade(events: GameEventMessage[]): Omit<GradeBanner, 'key'> | null {
  // 업힌 말이 함께 들어오면 진급이 여럿이다. 마지막 학년 하나만 띄운다.
  const event = events.findLast((item) => item.type === 'GRADE_UP');
  return event && event.finishedCount < 4
    ? { seat: event.seat, finishedCount: event.finishedCount }
    : null;
}

export function useGradeBanner(
  seq: number,
  lastAction: GameState['lastAction'],
  movingSeq: number | null,
): GradeBanner | null {
  return useArrivalCue(seq, lastAction, movingSeq, BANNER_MS, readGrade);
}
