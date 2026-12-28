import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CapToss } from './CapToss';

const layer = (color: string | null | undefined) =>
  render(<CapToss color={color} />).container.querySelector<HTMLElement>('.ub-caps')!;

describe('CapToss', () => {
  it('학사모 14개를 장식으로 그린다', () => {
    const caps = layer('#C1272D');

    expect(caps).toHaveAttribute('aria-hidden', 'true');
    expect(caps.querySelectorAll('.ub-caps__cap svg')).toHaveLength(14);
  });

  it.each([
    ['#C1272D', '#C1272D'],
    [null, 'var(--color-gold)'],
    [undefined, 'var(--color-gold)'],
    ['빨강', 'var(--color-gold)'],
  ])('학교 색이 %s면 술은 %s다', (color, tassel) => {
    expect(layer(color).style.getPropertyValue('--tassel')).toBe(tassel);
  });

  it('남색 모자에 묻히지 않게 끈 밑에 테를 깐다', () => {
    const svg = layer('#041E42').querySelector('svg')!;
    const edge = svg.querySelector('.ub-caps__cord-edge')!;
    const cord = svg.querySelector('.ub-caps__cord')!;

    expect(edge.getAttribute('d')).toBe(cord.getAttribute('d'));
    // 먼저 그린 것이 밑에 깔린다.
    expect(edge.nextElementSibling).toBe(cord);
  });

  it('2초 안에 모두 떨어지게 늦춤을 둔다', () => {
    const delays = [...layer(null).querySelectorAll<HTMLElement>('.ub-caps__cap')].map((cap) =>
      Number.parseFloat(cap.style.getPropertyValue('--delay')),
    );

    // 한 개의 움직임은 1.6초다.
    expect(delays).toHaveLength(14);
    expect(Math.max(...delays)).toBeLessThanOrEqual(0.4);
  });
});
