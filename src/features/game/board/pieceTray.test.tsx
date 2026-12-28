import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SchoolLook } from '@/features/university/api';
import { PieceTray } from './PieceTray';

const hanul: SchoolLook = {
  name: '한울대학교',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: null,
};

function tray(props: Partial<React.ComponentProps<typeof PieceTray>> = {}) {
  return render(<PieceTray look={hanul} mine waiting={3} finished={1} {...props} />);
}

describe('PieceTray', () => {
  it('입학 대기와 졸업 수를 글자로 보인다', () => {
    tray();

    expect(screen.getByText('입학 대기 3')).toBeInTheDocument();
    expect(screen.getByText('1학년 수료')).toBeInTheDocument();
  });

  it('배지 개수는 대기 + 졸업과 같고, 장식이라 스크린리더에 읽히지 않는다', () => {
    const { container } = tray({ waiting: 2, finished: 1 });

    expect(container.querySelectorAll('.ub-tray__piece')).toHaveLength(3);
    for (const badge of container.querySelectorAll('.ub-school-badge')) {
      expect(badge.getAttribute('aria-hidden') === 'true' || badge.getAttribute('alt') === '').toBe(
        true,
      );
    }
  });

  it('졸업한 말만 흐리게 보이는 클래스를 갖는다', () => {
    const { container } = tray({ waiting: 2, finished: 1 });

    expect(container.querySelectorAll('.ub-tray__piece--finished')).toHaveLength(1);
  });

  it('0이어도 깨지지 않고 숫자를 보인다', () => {
    const { container } = tray({ waiting: 0, finished: 0 });

    expect(screen.getByText('입학 대기 0')).toBeInTheDocument();
    expect(screen.getByText('수료 전')).toBeInTheDocument();
    expect(container.querySelectorAll('.ub-tray__piece')).toHaveLength(0);
  });

  it('네 말이 모두 들어오면 4학년 수료와 졸업을 보인다', () => {
    tray({ waiting: 0, finished: 4 });

    expect(screen.getByText('4학년 수료 · 졸업')).toBeInTheDocument();
  });

  it('이름표가 내 것·상대 것을 구분하고 학교 이름을 담는다', () => {
    const mine = tray({ mine: true });
    expect(screen.getByRole('region', { name: '내 말 · 한울대학교' })).toHaveClass('ub-tray--mine');
    mine.unmount();

    tray({ mine: false });
    expect(screen.getByRole('region', { name: '상대 말 · 한울대학교' })).toHaveClass(
      'ub-tray--theirs',
    );
  });

  it('학교 이름이 비어 있으면 이름표에 가운뎃점을 남기지 않는다', () => {
    tray({ look: { ...hanul, name: '' }, mine: true });

    expect(screen.getByRole('region', { name: '내 말' })).toBeInTheDocument();
  });

  describe('입학 대기 말 올리기', () => {
    it('onPickWaiting이 없으면 버튼이 없다', () => {
      tray();

      expect(screen.queryByRole('button', { name: '새 말 올리기' })).toBeNull();
    });

    it('onPickWaiting이 있고 대기 말이 있으면 버튼을 눌러 부른다', () => {
      const onPickWaiting = vi.fn();
      tray({ onPickWaiting });

      fireEvent.click(screen.getByRole('button', { name: '새 말 올리기' }));

      expect(onPickWaiting).toHaveBeenCalledTimes(1);
    });

    it('올릴 대기 말이 없으면 prop이 있어도 버튼이 없다', () => {
      tray({ onPickWaiting: vi.fn(), waiting: 0 });

      expect(screen.queryByRole('button', { name: '새 말 올리기' })).toBeNull();
    });
  });
});
