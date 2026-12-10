import type { PieceInfo } from '../protocol';
import { nodeAt } from './nodes';

/** 같은 칸에 있는 같은 편 말들(업힌 한 묶음). */
export interface Stack {
  node: number;
  pieceIds: number[];
}

/** 한 편의 말을 그리는 데 필요한 모양: 판 위의 묶음과, 판 밖(입학 대기·졸업)의 말 번호. */
export interface SideLayout {
  stacks: Stack[];
  waiting: number[];
  finished: number[];
}

/** 말이 머무는 칸은 1~28이다. 0(참먹이)은 출발·도착점이라 말이 서 있지 않는다. */
function isStandingNode(node: number | null): node is number {
  return node !== null && node !== 0 && nodeAt(node) !== null;
}

const byNumber = (a: number, b: number) => a - b;

/**
 * 서버가 준 한 편의 말 4개를 칸별 묶음으로 바꾼다. 같은 칸의 말은 하나의 묶음이다(서버가 따로 묶음을 보내지 않는다).
 * 판 위인데 칸 번호가 없거나 범위 밖인 말은 건너뛴다(그릴 곳이 없다).
 */
export function layoutSide(side: PieceInfo[]): SideLayout {
  const byNode = new Map<number, number[]>();
  const waiting: number[] = [];
  const finished: number[] = [];
  for (const piece of side) {
    if (piece.state === 'WAITING') {
      waiting.push(piece.id);
    } else if (piece.state === 'FINISHED') {
      finished.push(piece.id);
    } else if (isStandingNode(piece.node)) {
      byNode.set(piece.node, [...(byNode.get(piece.node) ?? []), piece.id]);
    }
  }
  const stacks = [...byNode.entries()]
    .sort(([a], [b]) => a - b)
    .map(([node, pieceIds]) => ({ node, pieceIds: pieceIds.sort(byNumber) }));
  return { stacks, waiting: waiting.sort(byNumber), finished: finished.sort(byNumber) };
}
