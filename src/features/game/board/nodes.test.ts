import { describe, expect, it } from 'vitest';
import { BOARD_SIZE, describeNode, LINKS, NODES, nodeAt } from './nodes';

/** 서버 문서(`docs/game-board.md`)의 "출발 칸별 길" 표. 도착점(0)은 길에 담기지 않는다. */
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const DOC_ROUTES: Record<number, number[]> = {
  0: range(1, 19),
  1: range(2, 19),
  4: range(5, 19),
  5: [20, 21, 22, 23, 24, 15, 16, 17, 18, 19],
  6: range(7, 19),
  9: range(10, 19),
  10: [25, 26, 22, 27, 28],
  11: range(12, 19),
  14: range(15, 19),
  15: range(16, 19),
  18: [19],
  19: [],
  20: [21, 22, 23, 24, 15, 16, 17, 18, 19],
  21: [22, 23, 24, 15, 16, 17, 18, 19],
  22: [27, 28],
  23: [24, 15, 16, 17, 18, 19],
  24: [15, 16, 17, 18, 19],
  25: [26, 22, 27, 28],
  26: [22, 27, 28],
  27: [28],
  28: [],
};

const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const linked = new Set(LINKS.map(([a, b]) => key(a, b)));

describe('칸 좌표', () => {
  it('29칸이고 id가 0부터 28까지 순서대로다', () => {
    expect(NODES).toHaveLength(29);
    expect(NODES.map((node) => node.id)).toEqual(range(0, 28));
  });

  it('모든 칸이 viewBox 안에 있고 가장자리에서 30 이상 떨어져 있다', () => {
    for (const { x, y } of NODES) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(30);
      expect(Math.max(x, y)).toBeLessThanOrEqual(BOARD_SIZE - 30);
    }
  });

  it('어느 두 칸도 56보다 가까이 있지 않다', () => {
    for (const a of NODES) {
      for (const b of NODES) {
        if (a.id < b.id) {
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.id}-${b.id}`).toBeGreaterThanOrEqual(56);
        }
      }
    }
  });

  it('좌표 값이 문서와 같다', () => {
    const at = (id: number) => [NODES[id].x, NODES[id].y];
    expect(at(0)).toEqual([370, 370]);
    expect(at(1)).toEqual([370, 302]);
    expect(at(5)).toEqual([370, 30]);
    expect(at(10)).toEqual([30, 30]);
    expect(at(15)).toEqual([30, 370]);
    expect(at(22)).toEqual([200, 200]);
    expect(NODES[20].x).toBeCloseTo(313.33, 2);
    expect(NODES[20].y).toBeCloseTo(86.67, 2);
    expect(NODES[25].x).toBeCloseTo(86.67, 2);
    expect(NODES[25].y).toBeCloseTo(86.67, 2);
    expect(NODES[28].x).toBeCloseTo(313.33, 2);
    expect(NODES[28].y).toBeCloseTo(313.33, 2);
  });

  it('칸 종류가 문서와 같다', () => {
    const kinds = NODES.map((node) => node.kind);
    expect(kinds[0]).toBe('start');
    expect([5, 10, 15].map((id) => kinds[id])).toEqual(['corner', 'corner', 'corner']);
    expect(kinds[22]).toBe('room');
    for (const id of [20, 21, 23, 24, 25, 26, 27, 28]) {
      expect(kinds[id]).toBe('diagonal');
    }
    for (const id of [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19]) {
      expect(kinds[id]).toBe('edge');
    }
  });
});

describe('길 표', () => {
  it('서버 문서의 길 표와 어긋나지 않는다', () => {
    for (const [from, route] of Object.entries(DOC_ROUTES)) {
      const steps = [Number(from), ...route];
      for (let i = 0; i + 1 < steps.length; i += 1) {
        expect(linked.has(key(steps[i], steps[i + 1])), `${steps[i]}→${steps[i + 1]}`).toBe(true);
      }
      // 길이 끝나는 칸(19, 28)에서 한 칸 더 가면 도착점(0)이다.
      const end = steps[steps.length - 1];
      if (end === 19 || end === 28) {
        expect(linked.has(key(end, 0)), `${end}→0`).toBe(true);
      }
    }
  });

  it('LINKS는 32개이고 중복이 없고 모두 0~28 안이다', () => {
    expect(LINKS).toHaveLength(32);
    expect(linked.size).toBe(32);
    for (const [a, b] of LINKS) {
      expect(nodeAt(a)).not.toBeNull();
      expect(nodeAt(b)).not.toBeNull();
    }
  });
});

describe('nodeAt', () => {
  it('범위 밖·소수·NaN이면 null이다', () => {
    for (const bad of [-1, 29, 1.5, Number.NaN]) {
      expect(nodeAt(bad)).toBeNull();
    }
    expect(nodeAt(22)?.kind).toBe('room');
  });
});

describe('describeNode', () => {
  it('특별한 칸은 이름으로, 나머지는 번호로 부른다', () => {
    expect(describeNode(0)).toBe('출발점');
    expect(describeNode(5)).toBe('첫 모서리');
    expect(describeNode(10)).toBe('둘째 모서리');
    expect(describeNode(15)).toBe('셋째 모서리');
    expect(describeNode(22)).toBe('방');
    expect(describeNode(7)).toBe('7번 칸');
  });
});
