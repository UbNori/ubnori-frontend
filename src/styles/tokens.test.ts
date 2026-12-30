/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { contrastRatio, SURFACE } from '@/shared/theme/schoolColor';

const css = readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');

/** tokens.css의 색 변수 값. var(--x)는 따라가서 #rrggbb를 돌려준다. */
function token(name: string): string {
  const value = new RegExp(`${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim();
  if (!value) {
    throw new Error(`토큰이 없다: ${name}`);
  }
  const ref = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  if (ref) {
    return token(ref);
  }
  if (!/^#[0-9a-f]{6}$/i.test(value)) {
    throw new Error(`#rrggbb가 아니다: ${name} = ${value}`);
  }
  return value.toLowerCase();
}

describe('색 토큰', () => {
  // 글자는 4.5:1, 큰 글씨·입력 테두리·초점 테두리는 3:1 이상이어야 한다.
  it.each([
    ['--color-text', '--color-bg', 4.5],
    ['--color-text-muted', '--color-bg', 4.5],
    ['--color-text-muted', '--color-surface', 4.5],
    ['--color-white', '--color-navy', 4.5],
    ['--color-gold', '--color-navy', 4.5],
    ['--color-white', '--color-vermilion', 3],
    ['--color-danger', '--color-bg', 4.5],
    ['--color-danger', '--color-danger-soft', 4.5],
    ['--color-success', '--color-success-soft', 4.5],
    ['--color-info', '--color-info-soft', 4.5],
    ['--color-disabled-text', '--color-disabled-bg', 4.5],
    ['--color-border-input', '--color-surface', 3],
    ['--color-border-input', '--color-bg', 3],
    ['--school-on-primary', '--school-primary', 4.5],
    ['--school-focus', '--color-bg', 3],
    ['--school-accent', '--color-surface', 3],
    ['--color-warning', '--color-warning-soft', 3],
    ['--color-text', '--color-warning-soft', 4.5],
    // 마루(화면 바탕)·나무 판·단청·한지 위에서 쓰는 조합
    ['--color-on-wood', '--color-floor', 4.5],
    ['--color-on-wood', '--color-wood', 4.5],
    ['--color-on-wood-muted', '--color-floor', 4.5],
    ['--color-on-wood-muted', '--color-wood', 4.5],
    ['--color-on-wood', '--color-red', 4.5],
    ['--color-on-wood', '--color-red-deep', 4.5],
    ['--color-on-wood', '--color-danger', 4.5],
    ['--color-text', '--color-surface', 4.5],
    ['--color-text', '--color-wood-light', 4.5],
    ['--color-text', '--color-wood-mid', 4.5],
    ['--color-gold', '--color-floor', 3],
    ['--color-gold', '--color-wood', 3],
    ['--color-danger', '--color-surface', 4.5],
    ['--color-success', '--color-surface', 4.5],
    // 고른 결과 칩의 고리(play.css)
    ['--color-red-deep', '--color-bg', 3],
  ] as const)('%s / %s 대비는 %s:1 이상이다', (fg, bg, min) => {
    expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });

  // 선택한 칸의 옅은 배경은 흰 카드와도, 화면 바탕과도 눈에 띄게 달라야 선택이 보인다.
  it.each([
    ['--color-surface', 1.2],
    ['--color-bg', 1.05],
  ] as const)('선택한 칸의 옅은 배경은 %s와 구별된다', (around, min) => {
    expect(contrastRatio(token('--school-primary-soft'), token(around))).toBeGreaterThanOrEqual(
      min,
    );
    expect(
      contrastRatio(token('--color-text'), token('--school-primary-soft')),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('학교 색 판단에 쓰는 종이 색은 --color-surface와 같다', () => {
    expect(SURFACE).toBe(token('--color-surface'));
  });

  it('학교 색이 없으면 남색을 쓴다', () => {
    expect(token('--school-primary')).toBe('#14213d');
  });
});
