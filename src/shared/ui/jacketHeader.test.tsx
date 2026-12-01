import { render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import whiteLogo from '@/assets/brand/ubnori-wordmark-white.svg';
import navyLogo from '@/assets/brand/ubnori-wordmark.svg';
import { JacketHeader } from '.';

const show = (header: ReactElement) => render(<MemoryRouter>{header}</MemoryRouter>);

// alt=""인 장식 그림은 역할로 찾기 어려워 링크 안에서 직접 찾는다.
const logo = () => screen.getByRole('link', { name: '윱놀이 홈' }).querySelector('img');

describe('JacketHeader', () => {
  it('제목을 h1로 보여 주고, 첫 화면으로 가는 로고를 둔다', () => {
    show(<JacketHeader title="로비" />);

    expect(screen.getByRole('heading', { level: 1, name: '로비' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '윱놀이 홈' })).toHaveAttribute('href', '/');
    expect(logo()).toHaveAttribute('src', whiteLogo);
  });

  it('제목을 안 주면 제목 요소를 만들지 않는다', () => {
    show(<JacketHeader />);

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('어두운 학교 색이면 그 색을 입히고 흰 로고를 쓴다', () => {
    show(<JacketHeader title="t" schoolColor="#C1272D" />);
    const header = screen.getByRole('banner');

    expect(header).toHaveClass('ub-jacket--school');
    expect(header.style.getPropertyValue('--school-primary')).toBe('#C1272D');
    expect(logo()).toHaveAttribute('src', whiteLogo);
  });

  it('밝은 학교 색이면 글자색은 남색이고 남색 로고를 쓴다', () => {
    show(<JacketHeader title="t" schoolColor="#ffd700" />);

    expect(screen.getByRole('banner').style.getPropertyValue('--school-on-primary')).toBe(
      '#14213d',
    );
    expect(logo()).toHaveAttribute('src', navyLogo);
  });

  it.each(['', 'red', '#fff'])('학교 색이 "%s"이면 남색 머리다', (color) => {
    show(<JacketHeader title="t" schoolColor={color} />);

    expect(screen.getByRole('banner')).not.toHaveClass('ub-jacket--school');
    expect(logo()).toHaveAttribute('src', whiteLogo);
  });

  it('단계를 주면 지금 단계를 알린다', () => {
    show(
      <JacketHeader title="t" steps={{ labels: ['약관', '학교', '증명서', '심사'], current: 1 }} />,
    );
    const list = screen.getByRole('list', { name: '4단계 중 2단계' });

    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(within(list).getByText('학교')).toHaveAttribute('aria-current', 'step');
  });

  it('제목을 눈에만 숨길 수 있다(화면낭독기는 읽는다)', () => {
    show(<JacketHeader title="로그인" hideTitle />);

    expect(screen.getByRole('heading', { level: 1, name: '로그인' })).toHaveClass(
      'ub-visually-hidden',
    );
  });

  it.each(['centered', 'hero'] as const)('%s 모양을 고를 수 있다', (layout) => {
    show(<JacketHeader layout={layout} />);

    expect(screen.getByRole('banner')).toHaveClass(`ub-jacket--${layout}`);
  });

  it('뒤로 가기를 주면 링크를 보여 준다', () => {
    show(<JacketHeader title="t" back={{ to: '/lobby', label: '로비' }} />);

    expect(screen.getByRole('link', { name: '로비' })).toHaveAttribute('href', '/lobby');
  });
});
