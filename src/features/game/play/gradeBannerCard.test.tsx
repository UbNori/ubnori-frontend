import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SchoolLook } from '@/features/university/api';
import { GradeBannerCard } from './GradeBannerCard';

const hanul: SchoolLook = {
  name: '한울대학교',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: null,
};
const banner = (finishedCount: number, seat = 0) => ({ key: 6, seat, finishedCount });
const card = (container: HTMLElement) => container.querySelector('.ub-grade');

describe('GradeBannerCard', () => {
  it('배너가 없어도 live 영역은 있고 비어 있다', () => {
    const { container } = render(<GradeBannerCard banner={null} mySeat={0} look={null} />);

    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(card(container)).toBeNull();
  });

  it('내 말: 학교 심볼·학년 수료·진급을 보이고, 읽어 주는 글은 한 번이다', () => {
    const { container } = render(<GradeBannerCard banner={banner(1)} mySeat={0} look={hanul} />);

    expect(screen.getByRole('status').textContent).toBe('1학년 수료, 2학년 진급');
    expect(card(container)).toHaveAttribute('aria-hidden', 'true');
    expect(card(container)).toHaveTextContent('1학년 수료2학년 진급');
    expect(card(container)?.querySelector('.ub-school-badge')).not.toBeNull();
  });

  it('상대 말은 "상대"를 붙인다', () => {
    const { container } = render(<GradeBannerCard banner={banner(1, 1)} mySeat={0} look={hanul} />);

    expect(screen.getByRole('status').textContent).toBe('상대 1학년 수료, 2학년 진급');
    expect(container.querySelector('.ub-grade__title')).toHaveTextContent('상대 1학년 수료');
  });

  it('3번째는 졸업반을 강조한다', () => {
    const { container } = render(<GradeBannerCard banner={banner(3)} mySeat={0} look={hanul} />);

    expect(screen.getByRole('status').textContent).toBe('3학년 수료, 졸업반');
    expect(container.querySelector('.ub-grade__next--senior')).toHaveTextContent('졸업반');
  });

  it('학교를 모르면 심볼 없이 글만 보인다', () => {
    const { container } = render(<GradeBannerCard banner={banner(2)} mySeat={0} look={null} />);

    expect(card(container)).toHaveTextContent('2학년 수료3학년 진급');
    expect(card(container)?.querySelector('.ub-school-badge')).toBeNull();
  });
});
