import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SchoolLook } from '@/features/university/api';
import { env } from '@/shared/config/env';
import { PieceMarker } from './PieceMarker';

const hanul: SchoolLook = {
  name: '한울대학교',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: null,
};

function mark(overrides: Partial<React.ComponentProps<typeof PieceMarker>> = {}) {
  return render(
    <svg>
      <PieceMarker
        x={100}
        y={50}
        count={1}
        look={hanul}
        mine
        label="내 말 1개, 7번 칸"
        {...overrides}
      />
    </svg>,
  );
}

const face = (container: HTMLElement) => container.querySelector('.ub-piece__face') as SVGElement;
const letter = (container: HTMLElement) => container.querySelector('.ub-piece__letter');

describe('PieceMarker', () => {
  afterEach(() => {
    env.showSchoolSymbols = false;
  });

  it('이름표가 role=img의 이름이고 (x, y)에 놓인다', () => {
    const { container } = mark();

    expect(screen.getByRole('img', { name: '내 말 1개, 7번 칸' })).toBe(
      container.querySelector('g'),
    );
    expect(container.querySelector('g')).toHaveAttribute('transform', 'translate(100 50)');
  });

  it('교표를 끈 기본 상태에서는 주소가 있어도 첫 글자 말이다', () => {
    const { container } = mark({ look: { ...hanul, symbolUrl: '/api/universities/1/symbol' } });

    expect(container.querySelector('image')).toBeNull();
    expect(letter(container)).toHaveTextContent('한');
  });

  it('심볼이 있으면 API 서버 기준 주소의 그림을 통째로 놓는다', () => {
    env.showSchoolSymbols = true;
    const symbolUrl = '/api/universities/1/symbol?v=abc';
    const { container } = mark({ look: { ...hanul, symbolUrl } });

    const image = container.querySelector('image');
    expect(image).toHaveAttribute('href', `${env.apiBaseUrl}${symbolUrl}`);
    expect(image?.getAttribute('preserveAspectRatio')).toContain('meet');
    expect(letter(container)).toBeNull();
  });

  it('심볼을 못 불러오면 학교 색 와펜과 첫 글자로 바뀐다', () => {
    env.showSchoolSymbols = true;
    const { container } = mark({ look: { ...hanul, symbolUrl: '/api/universities/1/symbol' } });

    fireEvent.error(container.querySelector('image') as Element);

    expect(container.querySelector('image')).toBeNull();
    expect(letter(container)).toHaveTextContent('한');
    expect(face(container).style.fill).toBe('rgb(193, 39, 45)');
  });

  it('심볼이 없으면 처음부터 와펜이다', () => {
    const { container } = mark();

    expect(container.querySelector('image')).toBeNull();
    expect(letter(container)).toHaveTextContent('한');
  });

  it.each(['red', '', '#fff'])('학교 색이 "%s"이면 남색 와펜이다', (primaryColor) => {
    const { container } = mark({ look: { ...hanul, primaryColor } });

    expect(face(container).style.fill).toBe('rgb(20, 33, 61)');
    expect((letter(container) as SVGElement).style.fill).toBe('rgb(255, 255, 255)');
  });

  it('밝은 학교 색이면 글자는 남색이다', () => {
    const { container } = mark({ look: { ...hanul, primaryColor: '#ffd700' } });

    expect((letter(container) as SVGElement).style.fill).toBe('rgb(20, 33, 61)');
  });

  it('흰색 학교 색이어도 글자가 읽힌다', () => {
    const { container } = mark({ look: { ...hanul, primaryColor: '#ffffff' } });

    expect((letter(container) as SVGElement).style.fill).toBe('rgb(20, 33, 61)');
  });

  it('약칭이 비어 있으면 ?를 쓴다', () => {
    const { container } = mark({ look: { ...hanul, shortName: '' } });

    expect(letter(container)).toHaveTextContent('?');
  });

  it('약칭의 첫 글자만 보인다', () => {
    const { container } = mark({ look: { ...hanul, shortName: '새빛' } });

    expect(letter(container)).toHaveTextContent(/^새$/);
  });

  it('개수가 1이면 숫자를 안 보이고, 2 이상이면 보인다', () => {
    const one = mark({ count: 1 });
    expect(one.container.querySelector('.ub-piece__count')).toBeNull();
    one.unmount();

    const two = mark({ count: 2 });
    expect(two.container.querySelector('.ub-piece__count')).toHaveTextContent('2');
  });

  it('내 말과 상대 말은 클래스로 구분한다', () => {
    const mine = mark({ mine: true });
    expect(mine.container.querySelector('g')).toHaveClass('ub-piece--mine');
    mine.unmount();

    const theirs = mark({ mine: false });
    expect(theirs.container.querySelector('g')).toHaveClass('ub-piece--theirs');
    expect(theirs.container.querySelector('g')).not.toHaveClass('ub-piece--mine');
  });

  it('심볼 그림은 고리 안쪽 원에 모서리까지 들어가는 크기다', () => {
    env.showSchoolSymbols = true;
    const { container } = render(
      <svg>
        <PieceMarker
          x={0}
          y={0}
          count={1}
          look={{ ...hanul, symbolUrl: '/api/universities/1/symbol?v=abc' }}
          mine={false}
          label="말"
        />
      </svg>,
    );

    const image = container.querySelector('image') as SVGImageElement;
    const halfDiagonal = (Number(image.getAttribute('width')) * Math.SQRT2) / 2;
    // 상대 말의 고리 선은 반지름 24에서 안쪽으로 1.5 들어온다.
    expect(halfDiagonal).toBeLessThanOrEqual(22.5);
  });

  describe('눌러서 고르기', () => {
    it('onPick이 없으면 그림이고 눌러도 아무 일이 없다', () => {
      const { container } = mark();

      expect(screen.getByRole('img', { name: '내 말 1개, 7번 칸' })).toBeInTheDocument();
      expect(screen.queryByRole('button')).toBeNull();
      expect(container.querySelector('.ub-piece__hit')).toBeNull();
      expect(container.querySelector('.ub-piece--pickable')).toBeNull();
    });

    it('onPick이 있으면 버튼이고 클릭·Enter·Space로 한 번씩 부른다', () => {
      const onPick = vi.fn();
      const { container } = mark({ onPick });
      const button = screen.getByRole('button', { name: '내 말 1개, 7번 칸' });

      fireEvent.click(button);
      fireEvent.keyDown(button, { key: 'Enter' });
      fireEvent.keyDown(button, { key: ' ' });

      expect(onPick).toHaveBeenCalledTimes(3);
      expect(button).toHaveAttribute('tabindex', '0');
      expect(container.querySelector('.ub-piece__hit')).not.toBeNull();
      expect(container.querySelector('.ub-piece--pickable')).not.toBeNull();
    });

    it('다른 키로는 부르지 않는다', () => {
      const onPick = vi.fn();
      mark({ onPick });

      fireEvent.keyDown(screen.getByRole('button'), { key: 'a' });
      fireEvent.keyDown(screen.getByRole('button'), { key: 'Tab' });

      expect(onPick).not.toHaveBeenCalled();
    });
  });
});
