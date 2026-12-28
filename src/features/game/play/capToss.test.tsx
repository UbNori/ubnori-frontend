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

  it('2초 안에 모두 떨어지게 늦춤을 둔다', () => {
    const delays = [...layer(null).querySelectorAll<HTMLElement>('.ub-caps__cap')].map((cap) =>
      Number.parseFloat(cap.style.getPropertyValue('--delay')),
    );

    // 한 개의 움직임은 1.6초다.
    expect(delays).toHaveLength(14);
    expect(Math.max(...delays)).toBeLessThanOrEqual(0.4);
  });
});
