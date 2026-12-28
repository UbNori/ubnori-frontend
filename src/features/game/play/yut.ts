import { layoutSide } from '../board/stacks';
import type { PieceInfo, TurnInfo, YutResult } from '../protocol';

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

export const YUT_MENTS: Record<YutResult, string> = {
  DO: '출석 체크',
  GAE: '과제 제출',
  GEOL: '중간고사 통과',
  YUT: 'A+',
  MO: '장학금!',
  BACK_DO: '재수강',
};

const FLAT_COUNT: Record<YutResult, number> = {
  DO: 1,
  GAE: 2,
  GEOL: 3,
  YUT: 4,
  MO: 0,
  BACK_DO: 1,
};

/**
 * 결과에 맞는 윷가락 4개의 면(`true`가 평평한 면). 0번은 표시 있는 "빽도 가락"이라, 빽도는 0번만 눕고 도는 0번이 눕지 않는다.
 * 어느 가락이 눕는지는 보기만 다른 것이라 `seed`(행동 번호)로 가능한 조합을 돌아가며 고른다.
 */
export function stickFaces(result: YutResult, seed: number): boolean[] {
  if (result === 'BACK_DO') {
    return [true, false, false, false];
  }
  const combos = Array.from({ length: 16 }, (_, mask) =>
    [0, 1, 2, 3].map((stick) => ((mask >> stick) & 1) === 1),
  ).filter(
    (faces) =>
      faces.filter(Boolean).length === FLAT_COUNT[result] && !(result === 'DO' && faces[0]),
  );
  return combos[seed % combos.length];
}

/** 방금 던진 결과를 아직 보이지 않을 때의 차례: 그 결과 하나를 빼고, 던질 기회가 남은 모습으로 되돌린다. */
export function maskThrow(turn: TurnInfo, result: YutResult): TurnInfo {
  const at = turn.pending.lastIndexOf(result);
  return {
    ...turn,
    pending: turn.pending.filter((_, index) => index !== at),
    throwsLeft: Math.max(1, turn.throwsLeft),
  };
}
