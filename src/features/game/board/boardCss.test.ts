/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/features/game/board/board.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

// jsdom은 CSS 배치와 색을 계산하지 못해서, 되돌리기 쉬운 약속을 CSS 글자로 지킨다.
describe('말판 CSS의 약속', () => {
  it('색은 토큰으로만 쓴다(학교 색은 인라인 스타일)', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  // 같은 학교끼리 만나면 학교 색으로는 편을 가를 수 없으므로, 고리의 모양(실선/점선)으로도 구분한다.
  it('내 말은 금색 실선 고리, 상대 말은 남색 점선 고리다', () => {
    const mine = rule('.ub-piece--mine .ub-piece__ring');
    expect(mine).toContain('stroke: var(--color-gold)');
    expect(mine).not.toContain('stroke-dasharray');

    const theirs = rule('.ub-piece--theirs .ub-piece__ring');
    expect(theirs).toContain('stroke: var(--color-navy)');
    expect(theirs).toContain('stroke-dasharray');
  });

  it('대기석도 내 쪽은 금색 실선, 상대 쪽은 남색 점선으로 구분한다', () => {
    expect(rule('.ub-tray--mine')).toContain('var(--color-gold)');
    expect(rule('.ub-tray--mine')).not.toContain('dashed');
    expect(rule('.ub-tray--theirs')).toContain('dashed');
  });

  // 가로 스크롤은 작은 휴대폰에서 판이 화면 밖으로 밀릴 때 생긴다. 판은 폭에 맞춰 줄고 높이는 비율대로 따라온다.
  it('판은 화면 폭에 맞춰 줄고 가로로 넘치지 않는다', () => {
    const svg = rule('.ub-board__svg');
    expect(svg).toContain('width: 100%');
    expect(svg).toContain('height: auto');
    expect(svg).toContain('max-width');
    expect(rule('.ub-board')).toContain('max-width');
  });

  // 글꼴을 키우면 대기석 안의 글자와 배지가 넓어진다. 줄을 바꾸지 못하거나 열 폭이 내용에 끌려가면 판 전체가 화면 밖으로 밀린다.
  it('글꼴을 키워도 대기석이 줄을 바꿔 판을 넓히지 않는다', () => {
    expect(rule('.ub-tray__group')).toContain('flex-wrap: wrap');
    expect(rule('.ub-tray__pieces')).toContain('flex-wrap: wrap');
    expect(rule('.ub-board')).toContain('grid-template-columns: minmax(0, 1fr)');
  });

  it('눌리는 말은 눌림 원이 보이지 않고, 커서·포커스·두꺼운 고리로 눈에 띈다', () => {
    expect(rule('.ub-piece__hit')).toContain('fill: transparent');
    expect(rule('.ub-piece--pickable')).toContain('cursor: pointer');
    expect(rule('.ub-piece--pickable:focus-visible')).toContain('outline');
    expect(rule('.ub-piece--pickable .ub-piece__ring')).toMatch(/stroke-width: [5-9]/);
  });

  // 같은 무게(클래스 두 개)의 규칙은 나중에 쓴 것이 이기므로, 눌리는 말의 두꺼운 고리는 내 말 고리 규칙보다 뒤에 있어야 한다.
  it('눌리는 말의 고리 규칙은 내 말 고리 규칙보다 뒤에 있다', () => {
    expect(css.indexOf('.ub-piece--pickable .ub-piece__ring {')).toBeGreaterThan(
      css.indexOf('.ub-piece--mine .ub-piece__ring {'),
    );
  });

  it('움직이는 말은 부드럽게 옮기고 클릭을 가로채지 않는다', () => {
    const moving = rule('.ub-piece--moving');

    expect(moving).toContain('transition: transform');
    expect(moving).toContain('pointer-events: none');
  });

  it('휴학 도장은 밑의 말 누름을 막지 않고, 붉은 잉크로 찍힌다', () => {
    expect(rule('.ub-stamp')).toContain('pointer-events: none');
    expect(rule('.ub-stamp__ghost')).toContain('opacity:');
    expect(rule('.ub-stamp__cover')).toContain('fill: var(--color-white)');
    // 도장 밑의 말은 보이지 않을 뿐 눌린다. 키보드 초점이 가면 다시 보인다.
    expect(rule('.ub-piece--covered')).toContain('opacity: 0');
    expect(rule('.ub-piece--covered:focus-visible')).toContain('opacity: 1');
    expect(rule('.ub-stamp__ink')).toContain('animation: ub-stamp-in 0.2s');
    expect(rule('.ub-stamp__ring')).toContain('stroke: var(--color-danger)');
    expect(rule('.ub-stamp__ring')).toContain('stroke-width: 4');
  });
});
