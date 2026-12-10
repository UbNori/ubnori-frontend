/**
 * 윷판의 29칸 좌표와 길. 칸 번호와 길은 서버 규칙 엔진(`Board`)이 정하고 `docs/game-board.md`(백엔드)에 있다.
 * 여기는 그것을 한 장의 그림(`BOARD_SIZE`×`BOARD_SIZE`)에 놓는 자리만 정한다. 그리기만 하고 규칙은 판정하지 않는다.
 */

/** 그림(SVG viewBox)의 한 변. */
export const BOARD_SIZE = 400;

export type NodeKind = 'start' | 'corner' | 'room' | 'diagonal' | 'edge';

export interface BoardNode {
  id: number;
  x: number;
  y: number;
  kind: NodeKind;
}

/** 모서리 칸까지 가장자리에서 떨어진 거리. 말(반지름 24)이 잘리지 않을 만큼. */
const MARGIN = 30;
const NEAR = MARGIN;
const FAR = BOARD_SIZE - MARGIN;
const CENTER = BOARD_SIZE / 2;

type Point = readonly [number, number];

/** `from`에서 `to`까지를 `steps`등분했을 때 `index`번째 점. 곱한 뒤에 나눠서 소수 오차를 줄인다. */
function between(from: Point, to: Point, index: number, steps: number): Point {
  return [
    from[0] + ((to[0] - from[0]) * index) / steps,
    from[1] + ((to[1] - from[1]) * index) / steps,
  ];
}

// 반시계 방향: 0(오른쪽 아래)에서 위로 5(오른쪽 위), 왼쪽으로 10(왼쪽 위), 아래로 15(왼쪽 아래), 오른쪽으로 0.
const START: Point = [FAR, FAR];
const CORNER_5: Point = [FAR, NEAR];
const CORNER_10: Point = [NEAR, NEAR];
const CORNER_15: Point = [NEAR, FAR];
const ROOM: Point = [CENTER, CENTER];

const points = new Map<number, Point>();

/** 바깥 한 변: `ids[0]`은 `from`에 놓고 `to` 바로 앞까지 같은 간격으로 놓는다(`to`는 다음 변의 첫 칸이다). */
function side(ids: number[], from: Point, to: Point) {
  ids.forEach((id, index) => points.set(id, between(from, to, index, ids.length)));
}

/** 지름길: 두 끝(모서리·방·출발) 사이의 안쪽 칸들을 같은 간격으로 놓는다. 끝 칸은 따로 놓인다. */
function diagonal(ids: number[], from: Point, to: Point) {
  ids.forEach((id, index) => points.set(id, between(from, to, index + 1, ids.length + 1)));
}

side([0, 1, 2, 3, 4], START, CORNER_5);
side([5, 6, 7, 8, 9], CORNER_5, CORNER_10);
side([10, 11, 12, 13, 14], CORNER_10, CORNER_15);
side([15, 16, 17, 18, 19], CORNER_15, START);
points.set(22, ROOM);
// 지름길 D1: 5 → 20 → 21 → 22(방) → 23 → 24 → 15
diagonal([20, 21], CORNER_5, ROOM);
diagonal([23, 24], ROOM, CORNER_15);
// 지름길 D2: 10 → 25 → 26 → 22(방) → 27 → 28 → 0
diagonal([25, 26], CORNER_10, ROOM);
diagonal([27, 28], ROOM, START);

function kindOf(id: number): NodeKind {
  if (id === 0) {
    return 'start';
  }
  if (id === 5 || id === 10 || id === 15) {
    return 'corner';
  }
  if (id === 22) {
    return 'room';
  }
  return id >= 20 ? 'diagonal' : 'edge';
}

export const NODES: readonly BoardNode[] = Object.freeze(
  Array.from({ length: 29 }, (_, id) => {
    const point = points.get(id);
    if (!point) {
      throw new Error(`칸 ${id}의 좌표가 없다`);
    }
    return Object.freeze({ id, x: point[0], y: point[1], kind: kindOf(id) });
  }),
);

/** 칸 번호 목록에서 이어진 두 칸씩의 쌍. */
function chain(ids: number[]): (readonly [number, number])[] {
  return ids.slice(1).map((id, index) => [ids[index], id] as const);
}

/** 이웃한 두 칸. 판의 선을 긋는 데 쓴다. */
export const LINKS: readonly (readonly [number, number])[] = Object.freeze(
  [
    // 바깥 테두리 0→1→…→19→0
    ...chain([...Array.from({ length: 20 }, (_, id) => id), 0]),
    // 지름길 D1, D2
    ...chain([5, 20, 21, 22, 23, 24, 15]),
    ...chain([10, 25, 26, 22, 27, 28, 0]),
  ].map((link) => Object.freeze(link)),
);

/** 0~28의 정수가 아니면 null. */
export function nodeAt(id: number): BoardNode | null {
  return Number.isInteger(id) && id >= 0 && id < NODES.length ? NODES[id] : null;
}

const SPECIAL_NAMES: Record<number, string> = {
  0: '출발점',
  5: '첫 모서리',
  10: '둘째 모서리',
  15: '셋째 모서리',
  22: '방',
};

/** 사람이 읽는 칸 이름(스크린리더 이름표용). */
export function describeNode(id: number): string {
  return SPECIAL_NAMES[id] ?? `${id}번 칸`;
}
