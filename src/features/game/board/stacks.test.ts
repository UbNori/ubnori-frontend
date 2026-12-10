import { describe, expect, it } from 'vitest';
import type { PieceInfo } from '../protocol';
import { layoutSide } from './stacks';

const onBoard = (id: number, node: number | null): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const finished = (id: number): PieceInfo => ({ id, state: 'FINISHED', node: null });

describe('layoutSide', () => {
  it('판 위의 말을 칸별로 묶는다', () => {
    const side = [onBoard(0, 7), onBoard(1, 12), onBoard(2, 7), waiting(3)];

    expect(layoutSide(side)).toEqual({
      stacks: [
        { node: 7, pieceIds: [0, 2] },
        { node: 12, pieceIds: [1] },
      ],
      waiting: [3],
      finished: [],
    });
  });

  it('말 순서가 뒤섞여 와도 같은 결과다', () => {
    const side = [onBoard(2, 7), waiting(3), onBoard(1, 12), onBoard(0, 7)];

    expect(layoutSide(side)).toEqual(layoutSide([...side].reverse()));
    expect(layoutSide(side).stacks[0]).toEqual({ node: 7, pieceIds: [0, 2] });
  });

  it('칸 번호가 큰 묶음이 뒤에 온다', () => {
    const { stacks } = layoutSide([onBoard(0, 22), onBoard(1, 3), onBoard(2, 15)]);

    expect(stacks.map((stack) => stack.node)).toEqual([3, 15, 22]);
  });

  it('졸업한 말과 입학 대기 말은 묶음에 넣지 않는다', () => {
    const layout = layoutSide([finished(2), waiting(1), onBoard(0, 5), finished(3)]);

    expect(layout.stacks).toEqual([{ node: 5, pieceIds: [0] }]);
    expect(layout.waiting).toEqual([1]);
    expect(layout.finished).toEqual([2, 3]);
  });

  it('네 말이 모두 졸업이면 판 위에 아무것도 없다', () => {
    const layout = layoutSide([finished(0), finished(1), finished(2), finished(3)]);

    expect(layout).toEqual({ stacks: [], waiting: [], finished: [0, 1, 2, 3] });
  });

  it.each([null, 0, 29, -1, 1.5, Number.NaN])(
    'ON_BOARD인데 node가 %s이면 그 말만 건너뛴다',
    (node) => {
      const layout = layoutSide([onBoard(0, node), onBoard(1, 9)]);

      expect(layout.stacks).toEqual([{ node: 9, pieceIds: [1] }]);
    },
  );

  it('빈 배열이면 모두 빈 목록이다', () => {
    expect(layoutSide([])).toEqual({ stacks: [], waiting: [], finished: [] });
  });
});
