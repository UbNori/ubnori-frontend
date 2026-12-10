import { layoutSide } from '../board/stacks';
import type { PieceInfo, YutResult } from '../protocol';

export const YUT_NAMES: Record<YutResult, string> = {
  DO: '도',
  GAE: '개',
  GEOL: '걸',
  YUT: '윷',
  MO: '모',
  BACK_DO: '빽도',
};

/** 결과를 보이는 순서(도 → 빽도). */
const ORDER: readonly YutResult[] = ['DO', 'GAE', 'GEOL', 'YUT', 'MO', 'BACK_DO'];

export interface ResultCount {
  result: YutResult;
  count: number;
}

/** 쌓인 결과를 종류별로 센다. 순서는 입력과 상관없이 고정이다. */
export function groupPending(pending: readonly YutResult[]): ResultCount[] {
  return ORDER.map((result) => ({
    result,
    count: pending.filter((item) => item === result).length,
  })).filter(({ count }) => count > 0);
}

/**
 * 이 결과로 움직여 볼 수 있는 말의 번호(오름차순). 업힌 묶음은 서버가 통째로 움직이므로 가장 작은 번호 하나가 대표이고,
 * 입학 대기 말은 같은 효과라 가장 작은 번호 하나다. 빽도는 판 위의 말만 쓴다. 실제로 갈 수 있는지는 서버가 판정한다.
 */
export function moveCandidates(side: readonly PieceInfo[], result: YutResult): number[] {
  const { stacks, waiting } = layoutSide([...side]);
  const ids = stacks.map((stack) => stack.pieceIds[0]);
  if (result !== 'BACK_DO' && waiting.length > 0) {
    ids.push(waiting[0]);
  }
  return ids.sort((a, b) => a - b);
}
