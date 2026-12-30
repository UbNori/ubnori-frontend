import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { env } from '@/shared/config/env';
import type { University } from './api';
import { SchoolBadge } from './SchoolBadge';

const hanul: University = {
  id: 1,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: '/api/universities/1/symbol?v=0123456789ab',
};
const saebit: University = {
  id: 2,
  name: '샘플대학교 새빛',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};

describe('교표를 끈 기본 상태', () => {
  it('교표 주소가 있어도 첫 글자 아이콘을 보인다', () => {
    const { container } = render(<SchoolBadge school={hanul} labelled />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('img', { name: '샘플대학교 한울' })).toHaveTextContent('한');
  });
});

describe('학교 배지(교표를 켰을 때)', () => {
  beforeEach(() => {
    env.showSchoolSymbols = true;
  });
  afterEach(() => {
    env.showSchoolSymbols = false;
  });

  it('심볼 주소 앞에 API 주소를 붙여 보여 준다', () => {
    render(<SchoolBadge school={hanul} labelled />);

    const image = screen.getByRole('img', { name: '샘플대학교 한울' });
    expect(image).toHaveAttribute('src', `${env.apiBaseUrl}${hanul.symbolUrl}`);
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('이름이 옆에 있는 곳에서는 심볼을 장식으로 둔다', () => {
    const { container } = render(<SchoolBadge school={hanul} />);

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('심볼이 없으면 학교 색 와펜이고, labelled면 학교 이름으로 읽힌다', () => {
    render(<SchoolBadge school={saebit} labelled />);

    const patch = screen.getByRole('img', { name: '샘플대학교 새빛' });
    expect(patch).toHaveTextContent('새');
    expect(patch.style.background).not.toBe('');
  });

  it('못 불러오면 와펜으로 바뀌고, 주소가 바뀌면 다시 시도한다', () => {
    const { container, rerender } = render(<SchoolBadge school={hanul} labelled />);

    fireEvent.error(screen.getByRole('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('한')).toBeInTheDocument();

    const symbolUrl = '/api/universities/1/symbol?v=ba9876543210';
    rerender(<SchoolBadge school={{ ...hanul, symbolUrl }} labelled />);
    expect(container.querySelector('img')).toHaveAttribute('src', `${env.apiBaseUrl}${symbolUrl}`);
  });
});

describe('SchoolBadge가 받는 학교 모양', () => {
  it('번호 없이 이름·약칭·색·심볼만 있는 학교도 그린다', () => {
    render(
      <SchoolBadge
        school={{ name: '한울대학교', shortName: '한울', primaryColor: '#C1272D', symbolUrl: null }}
      />,
    );

    expect(screen.getByText('한')).toBeInTheDocument();
  });
});
