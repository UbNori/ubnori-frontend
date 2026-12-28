import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThrowStage } from './ThrowStage';
import type { ThrowShow } from './useThrowShow';

const gae: ThrowShow = {
  key: 6,
  seat: 0,
  result: 'GAE',
  faces: [false, true, false, true],
  unusable: false,
};

const sticks = (container: HTMLElement) => [
  ...container.querySelectorAll<SVGGElement>('.ub-throw__stick'),
];

describe('ThrowStage', () => {
  it('굴러가는 동안에는 결과를 알려 주지 않는다', () => {
    const { container } = render(<ThrowStage show={gae} rolling mySeat={0} />);

    expect(sticks(container)).toHaveLength(4);
    expect(container.querySelectorAll('[data-face]')).toHaveLength(0);
    expect(screen.queryByText(/과제 제출/)).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
    // 이름 줄의 자리는 비워 둔 채 잡아, 멈출 때 카드가 커지며 튀지 않게 한다.
    expect(container.querySelector('.ub-throw__name')?.textContent?.trim()).toBe('');
  });

  it('멈추면 서버 결과의 면과 이름·멘트를 보인다', () => {
    const { container } = render(<ThrowStage show={gae} rolling={false} mySeat={0} />);

    expect(sticks(container).map((stick) => stick.dataset.face)).toEqual([
      'round',
      'flat',
      'round',
      'flat',
    ]);
    expect(screen.getByText('개 · 과제 제출')).toBeInTheDocument();
    expect(screen.getByRole('status').textContent).toBe('내 결과: 개, 과제 제출');
  });

  it('상대 것은 상대라고 적는다', () => {
    render(<ThrowStage show={gae} rolling={false} mySeat={1} />);

    expect(screen.getByText('상대 · 개 · 과제 제출')).toBeInTheDocument();
    expect(screen.getByRole('status').textContent).toBe('상대 결과: 개, 과제 제출');
  });

  it('쓸 수 없는 결과를 알린다', () => {
    const backDo: ThrowShow = {
      ...gae,
      result: 'BACK_DO',
      faces: [true, false, false, false],
      unusable: true,
    };
    const { container } = render(<ThrowStage show={backDo} rolling={false} mySeat={0} />);

    expect(screen.getByText('쓸 수 있는 말이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('status').textContent).toBe(
      '내 결과: 빽도, 재수강, 쓸 수 있는 말이 없어요',
    );
    expect(container.querySelectorAll('.ub-throw__dot')).toHaveLength(1);
  });

  it('보일 것이 없으면 빈 읽기 영역만 남는다', () => {
    const { container } = render(<ThrowStage show={null} rolling={false} mySeat={0} />);

    expect(screen.getByRole('status').textContent).toBe('');
    expect(container.querySelector('svg')).toBeNull();
  });
});
