import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SchoolPatch } from '.';

const patch = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('SchoolPatch', () => {
  it('첫 글자만 보여 주고, 이름이 없으면 스크린리더에서 감춘다', () => {
    const { container } = render(<SchoolPatch letter="새빛" color="#1D4ED8" />);

    expect(patch(container)).toHaveTextContent(/^새$/);
    expect(patch(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('이름을 주면 그림으로 알린다', () => {
    render(<SchoolPatch letter="한" color="#C1272D" label="한울 와펜" />);

    expect(screen.getByRole('img', { name: '한울 와펜' })).toBeInTheDocument();
  });

  it('home은 학교 색 바탕에 읽히는 글자색을 쓴다', () => {
    const { container } = render(<SchoolPatch letter="밝" color="#ffd700" />);

    expect(patch(container).style.color).toBe('rgb(20, 33, 61)');
  });

  it('pending은 점선이고, 밝은 학교 색이면 글자를 남색으로 쓴다', () => {
    const { container } = render(<SchoolPatch letter="밝" color="#ffd700" variant="pending" />);

    expect(patch(container)).toHaveClass('ub-patch--pending');
    expect(patch(container).style.color).toBe('rgb(20, 33, 61)');
  });

  it('pending은 충분히 진한 학교 색이면 그 색 글자를 쓴다', () => {
    const { container } = render(<SchoolPatch letter="한" color="#C1272D" variant="pending" />);

    expect(patch(container).style.color).toBe('rgb(193, 39, 45)');
  });

  // 흰 바탕에 점선 테두리가 보여야 한다. 밝은 학교 색의 테두리는 안 보이므로 글자와 함께 남색으로 바꾼다.
  it('pending의 테두리는 밝은 학교 색이면 남색, 진한 학교 색이면 그 색이다', () => {
    const light = render(<SchoolPatch letter="밝" color="#ffd400" variant="pending" />);
    expect(patch(light.container)).toHaveStyle({ borderColor: '#14213d', color: '#14213d' });
    light.unmount();

    const dark = render(<SchoolPatch letter="한" color="#C1272D" variant="pending" />);
    expect(patch(dark.container)).toHaveStyle({ borderColor: '#C1272D', color: '#C1272D' });
  });

  it.each(['', 'red', '#fff'])('색이 "%s"이면 남색 와펜이다', (color) => {
    const { container } = render(<SchoolPatch letter="가" color={color} />);

    expect(patch(container).style.background).toContain('rgb(20, 33, 61)');
  });

  it.each([
    ['', '?'],
    ['🐯호랑이', '🐯'],
  ])('글자 "%s"는 "%s"로 보인다', (letter, shown) => {
    const { container } = render(<SchoolPatch letter={letter} color="#14213d" />);

    expect(patch(container).textContent).toBe(shown);
  });
});
