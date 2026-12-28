import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SchoolLook } from '@/features/university/api';
import type { PieceInfo } from '../protocol';
import { BoardView } from './BoardView';
import { LINKS, NODES } from './nodes';

const hanul: SchoolLook = {
  name: '한울대학교',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: null,
};
const saebit: SchoolLook = {
  name: '새빛대학교',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};

const onBoard = (id: number, node: number | null): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const finished = (id: number): PieceInfo => ({ id, state: 'FINISHED', node: null });

const start = () => [0, 1, 2, 3].map(waiting);

function board(props: Partial<React.ComponentProps<typeof BoardView>> = {}) {
  return render(
    <BoardView sides={[start(), start()]} mySeat={0} looks={[hanul, saebit]} {...props} />,
  );
}

describe('BoardView', () => {
  it('판은 이름이 "말판"인 묶음이고, svg에 viewBox가 있다', () => {
    const { container } = board();

    expect(screen.getByRole('group', { name: '말판' })).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 400 400');
  });

  it('칸 29개를 모두 그리고 각 칸에 data-node가 있다', () => {
    const { container } = board();

    const nodes = [...container.querySelectorAll('[data-node]')].map((el) =>
      Number(el.getAttribute('data-node')),
    );
    expect(nodes.sort((a, b) => a - b)).toEqual(Array.from({ length: 29 }, (_, i) => i));
  });

  it('출발·모서리·방은 다른 클래스로 강조한다', () => {
    const { container } = board();
    const cls = (id: number) =>
      container.querySelector(`[data-node="${id}"]`)?.getAttribute('class');

    expect(cls(0)).toContain('ub-board__node--start');
    for (const id of [5, 10, 15]) {
      expect(cls(id)).toContain('ub-board__node--corner');
    }
    expect(cls(22)).toContain('ub-board__node--room');
    expect(cls(7)).toContain('ub-board__node--edge');
    expect(cls(20)).toContain('ub-board__node--diagonal');
  });

  it('지름길을 포함해 길 개수만큼 선을 긋는다', () => {
    const { container } = board();

    expect(container.querySelectorAll('line[data-link]')).toHaveLength(LINKS.length);
  });

  it('내 말과 상대 말을 칸 위치에 그린다', () => {
    const sides = [
      [onBoard(0, 7), onBoard(1, 7), waiting(2), waiting(3)],
      [onBoard(0, 12), waiting(1), waiting(2), waiting(3)],
    ];
    board({ sides });

    const mine = screen.getByRole('img', { name: '내 말 2개, 7번 칸' });
    expect(within(mine).getByText('2')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '상대 말 1개, 12번 칸' })).toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(2);
  });

  it('모서리와 방 위의 말은 그 칸 이름으로 알린다', () => {
    board({ sides: [[onBoard(0, 5), onBoard(1, 22), waiting(2), waiting(3)], start()] });

    expect(screen.getByRole('img', { name: '내 말 1개, 첫 모서리' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '내 말 1개, 방' })).toBeInTheDocument();
  });

  it('졸업·대기 말은 판에 그리지 않고 대기석 숫자로 센다', () => {
    const sides = [
      [finished(0), finished(1), waiting(2), onBoard(3, 9)],
      [waiting(0), waiting(1), waiting(2), finished(3)],
    ];
    board({ sides });

    expect(screen.getAllByRole('img')).toHaveLength(1);
    const mine = screen.getByRole('region', { name: '내 말 · 한울대학교' });
    expect(within(mine).getByText('입학 대기 1')).toBeInTheDocument();
    expect(within(mine).getByText('2학년 수료')).toBeInTheDocument();
    const theirs = screen.getByRole('region', { name: '상대 말 · 새빛대학교' });
    expect(within(theirs).getByText('입학 대기 3')).toBeInTheDocument();
    expect(within(theirs).getByText('1학년 수료')).toBeInTheDocument();
  });

  it('위에 상대 대기석, 아래에 내 대기석을 놓는다(내가 1번 자리여도)', () => {
    const { container } = board({ mySeat: 1 });

    const regions = [...container.querySelectorAll('section')].map((el) =>
      el.getAttribute('aria-label'),
    );
    expect(regions).toEqual(['상대 말 · 한울대학교', '내 말 · 새빛대학교']);
  });

  it('sides가 비어 있으면(스냅샷 전) 빈 판만 그리고 오류가 없다', () => {
    const { container } = board({ sides: [], mySeat: null, looks: [] });

    expect(container.querySelectorAll('[data-node]')).toHaveLength(29);
    expect(screen.queryAllByRole('img')).toHaveLength(0);
    expect(container.querySelectorAll('section')).toHaveLength(0);
  });

  it('학교 정보가 없으면 남색 와펜 ?로 그린다', () => {
    const { container } = board({
      sides: [[onBoard(0, 7), waiting(1), waiting(2), waiting(3)], start()],
      looks: [null, saebit],
    });

    const marker = screen.getByRole('img', { name: '내 말 1개, 7번 칸' });
    expect(marker.querySelector('.ub-piece__letter')).toHaveTextContent('?');
    expect((marker.querySelector('.ub-piece__face') as SVGElement).style.fill).toBe(
      'rgb(20, 33, 61)',
    );
    expect(container.querySelector('section')).toHaveAttribute(
      'aria-label',
      '상대 말 · 새빛대학교',
    );
  });

  it('looks가 짧아도(자리에 학교 정보 없음) 깨지지 않는다', () => {
    board({ looks: [hanul] });

    expect(screen.getAllByRole('region')).toHaveLength(2);
  });

  it('ON_BOARD인데 node가 없는 말이 섞여 있어도 나머지를 그린다', () => {
    board({ sides: [[onBoard(0, null), onBoard(1, 9), waiting(2), waiting(3)], start()] });

    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: '내 말 1개, 9번 칸' })).toBeInTheDocument();
  });

  describe('눌러서 고르기', () => {
    const sides = [
      [onBoard(0, 7), onBoard(1, 7), onBoard(2, 9), waiting(3)],
      [onBoard(0, 12), waiting(1), waiting(2), waiting(3)],
    ];

    it('고를 수 있는 내 묶음과 대기석만 버튼이 되고, 누르면 대표 번호를 부른다', () => {
      const onPick = vi.fn();
      board({ sides, pick: { pieceIds: new Set([0, 2, 3]), onPick } });

      expect(screen.getAllByRole('button')).toHaveLength(3);
      fireEvent.click(screen.getByRole('button', { name: '내 말 2개, 7번 칸, 눌러서 움직이기' }));
      expect(onPick).toHaveBeenLastCalledWith(0);
      fireEvent.click(screen.getByRole('button', { name: '내 말 1개, 9번 칸, 눌러서 움직이기' }));
      expect(onPick).toHaveBeenLastCalledWith(2);
      fireEvent.click(screen.getByRole('button', { name: '새 말 올리기' }));
      expect(onPick).toHaveBeenLastCalledWith(3);
    });

    it('집합에 없는 묶음은 그림으로 남는다', () => {
      board({ sides, pick: { pieceIds: new Set([2]), onPick: vi.fn() } });

      expect(screen.getAllByRole('button')).toHaveLength(1);
      expect(screen.getByRole('img', { name: '내 말 2개, 7번 칸' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '새 말 올리기' })).toBeNull();
    });

    it('상대 말은 같은 번호가 집합에 있어도 눌리지 않는다', () => {
      board({ sides, pick: { pieceIds: new Set([0, 1, 2, 3]), onPick: vi.fn() } });

      expect(screen.getByRole('img', { name: '상대 말 1개, 12번 칸' })).toBeInTheDocument();
      // 내 쪽 버튼(묶음 2 + 대기석 1)뿐이다.
      expect(screen.getAllByRole('button')).toHaveLength(3);
    });

    it('pick이 없으면 버튼이 하나도 없다', () => {
      board({ sides });

      expect(screen.queryAllByRole('button')).toHaveLength(0);
    });
  });
});

describe('BoardView: 움직이는 말', () => {
  it('움직이는 말은 칸 자리에 transform으로 놓고 누를 수 없다', () => {
    board({
      moving: { key: 'moving-6', seq: 6, seat: 0, pieceIds: [0, 1], node: 7 },
      pick: { pieceIds: new Set([0]), onPick: vi.fn() },
    });

    const piece = screen.getByRole('img', { name: '내 말 2개, 이동 중' });
    expect(piece).toHaveClass('ub-piece--moving');
    expect(piece.style.transform).toBe(`translate(${NODES[7].x}px, ${NODES[7].y}px)`);
    expect(piece).toHaveTextContent('2');
  });

  it('참먹이 위의 움직이는 말도 그린다', () => {
    board({ moving: { key: 'moving-6', seq: 6, seat: 1, pieceIds: [2], node: 0 } });

    expect(screen.getByRole('img', { name: '상대 말 1개, 이동 중' })).toBeInTheDocument();
  });
});

describe('BoardView: 휴학 도장', () => {
  const stamp = (seat: number, node = 7, count = 1) => ({ key: 6, seat, count, node });
  const drawn = (container: HTMLElement) => container.querySelector('.ub-stamp');

  it('잡힌 칸에 잡힌 말과 도장을 맨 위에 그린다', () => {
    const { container } = board({ stamp: stamp(1, 7, 2) });

    expect(drawn(container)).toHaveAttribute('transform', `translate(${NODES[7].x} ${NODES[7].y})`);
    expect(drawn(container)).toHaveAttribute('aria-hidden', 'true');
    expect(drawn(container)).toHaveTextContent('2');
    expect(drawn(container)).toHaveTextContent('휴학');
    expect(drawn(container)?.querySelector('.ub-piece--theirs')).not.toBeNull();
    expect(container.querySelector('svg')?.lastElementChild).toBe(drawn(container));
  });

  // 흐린 말에 달면 도장에 묻혀 안 보인다.
  it('함께 잡힌 말의 수는 도장 위에 선명하게 보인다', () => {
    const { container } = board({ stamp: stamp(1, 7, 2) });

    expect(container.querySelector('.ub-stamp__ink .ub-piece__count')).toHaveTextContent('2');
    expect(container.querySelector('.ub-stamp__ghost .ub-piece__count')).toBeNull();
  });

  // 잡은 말이 흐린 말 사이로 비치면 누가 잡혔는지 알 수 없다.
  it('도장이 뜬 칸의 말은 숨기고, 그래도 누를 수 있다', () => {
    const onPick = vi.fn();
    board({
      sides: [[onBoard(0, 7), onBoard(1, 7), onBoard(2, 3), waiting(3)], start()],
      stamp: stamp(1),
      pick: { pieceIds: new Set([0]), onPick },
    });
    const under = screen.getByRole('button', { name: /^내 말 2개/ });

    expect(under).toHaveClass('ub-piece--covered');
    expect(screen.getByRole('img', { name: /^내 말 1개/ })).not.toHaveClass('ub-piece--covered');
    fireEvent.click(under);
    expect(onPick).toHaveBeenCalledWith(0);
  });

  it('흐린 말 밑에는 흐리지 않은 바탕을 깐다', () => {
    const { container } = board({ stamp: stamp(1) });
    const cover = container.querySelector('.ub-stamp__cover');

    expect(cover).toBe(drawn(container)?.firstElementChild);
    expect(cover?.nextElementSibling).toHaveClass('ub-stamp__ghost');
  });

  it('모서리 칸에서도 개수 배지가 판 안에 든다', () => {
    const { container } = board({ stamp: stamp(1, 5, 2) });
    const badge = container.querySelector('.ub-stamp__ink .ub-piece__count')?.parentElement;
    const [x, y] = (badge?.getAttribute('transform')?.match(/-?\d+/g) ?? []).map(Number);

    // 반지름 10과 선의 바깥 절반 1까지 판 안이어야 한다.
    expect(NODES[5].x + x + 11).toBeLessThanOrEqual(400);
    expect(NODES[5].y + y - 11).toBeGreaterThanOrEqual(0);
  });

  it('하나만 잡혔으면 수를 달지 않는다', () => {
    const { container } = board({ stamp: stamp(1) });

    expect(container.querySelector('.ub-stamp .ub-piece__count')).toBeNull();
  });

  it.each([
    [1, '상대 말 1개 휴학'],
    [0, '내 말 1개 휴학'],
  ])('%i번 자리 말이 잡히면 "%s"라고 읽어 준다', (seat, text) => {
    board({ stamp: stamp(seat) });

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('도장이 없으면 그림도 알림 글도 없다', () => {
    const { container } = board({ stamp: null });

    expect(drawn(container)).toBeNull();
    expect(screen.queryByText(/휴학/)).toBeNull();
  });

  it('가장자리 칸에서도 고리가 판 안에 든다', () => {
    const { container } = board({ stamp: stamp(1, 0) });
    const radius = Number(container.querySelector('.ub-stamp__ring')?.getAttribute('r'));

    // 고리 선의 바깥 절반(2)까지 판(400) 안이어야 한다.
    expect(radius).toBeGreaterThan(0);
    expect(NODES[0].x + radius + 2).toBeLessThanOrEqual(400);
  });
});
