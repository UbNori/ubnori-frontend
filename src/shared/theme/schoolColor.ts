import type { CSSProperties } from 'react';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const NAVY = '#14213d';
const WHITE = '#ffffff';
const BLACK = '#000000';

/** 백엔드가 내려주는 학교 컬러 형식(#RRGGBB)인지 확인한다. */
export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

function toRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

/** WCAG 상대 휘도. 0(검정)~1(흰색). */
function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 두 색의 명도 대비(1~21). 글자 읽기 기준은 4.5 이상. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const READABLE = 4.5;

/**
 * 학교 컬러 위에 올릴 글자색. 흰색과 남색 중 대비가 높은 쪽을 쓰되, 빨강·회색처럼 중간 밝기라
 * 둘 다 4.5:1에 못 미치면 검정을 쓴다(흰색과 검정 중 하나는 어떤 색에서도 4.5:1을 넘는다).
 */
export function readableTextOn(background: string): string {
  const best = contrastRatio(background, WHITE) >= contrastRatio(background, NAVY) ? WHITE : NAVY;
  if (contrastRatio(background, best) >= READABLE) {
    return best;
  }
  return contrastRatio(background, WHITE) >= contrastRatio(background, BLACK) ? WHITE : BLACK;
}

const NON_TEXT = 3;

/** 카드의 한지 색. tokens.css의 --color-surface와 같다(tokens.test.ts가 지킨다). */
export const SURFACE = '#f4e9ce';

/**
 * 한지(카드) 위의 테두리·진행 표시에 쓰는 학교 컬러. 한지와 3:1 이상이면 그대로, 너무 밝으면 남색을 쓴다
 * (예: 노랑 테두리는 카드에서 보이지 않는다). #RRGGBB가 아니어도 남색이다.
 */
export function accentOnSurface(color: string): string {
  return isHexColor(color) && contrastRatio(color, SURFACE) >= NON_TEXT ? color : NAVY;
}

/** 학교 컬러를 흰색과 섞은 옅은 배경색. */
function tint(hex: string, amount: number): string {
  const mixed = toRgb(hex).map((v) => Math.round(v + (255 - v) * amount));
  return `#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * 학교 컬러로 테마 변수를 만든다. 형식이 틀리면 빈 객체를 돌려줘 브랜드 기본색이 그대로 쓰인다.
 * 포커스 테두리는 학교 컬러가 너무 밝거나 어두워도 보이도록 항상 남색으로 둔다.
 */
export function schoolThemeVars(primaryColor: string): CSSProperties {
  if (!isHexColor(primaryColor)) {
    return {};
  }
  return {
    '--school-primary': primaryColor,
    '--school-on-primary': readableTextOn(primaryColor),
    '--school-primary-soft': tint(primaryColor, 0.88),
    '--school-accent': accentOnSurface(primaryColor),
  } as CSSProperties;
}
