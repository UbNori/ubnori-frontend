/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ROLL_MS } from './useThrowShow';

const css = readFileSync(resolve(process.cwd(), 'src/features/game/play/play.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

describe('게임 화면 CSS의 약속', () => {
  // 비어 있는 말풍선을 display:none으로 접근성 트리에서 빼면, 채워질 때 스크린리더가 읽지 못한다. 눈에만 안 보이게 한다.
  it('빈 말풍선은 접근성 트리에 남기고 자리만 차지하지 않는다', () => {
    const empty = rule('.ub-emote:empty');
    expect(empty).not.toContain('display: none');
    expect(empty).toContain('position: absolute');
    expect(empty).toContain('clip-path: inset(50%)');
  });

  it('색은 토큰으로만 쓴다', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('칩과 던지기 버튼은 누르기 쉬운 높이다', () => {
    expect(rule('.ub-chip')).toContain('min-height: 2.75rem');
    expect(rule('.ub-action__throw')).toContain('min-height: 2.75rem');
  });

  // 글꼴을 키우면 칩이 길어진다. 줄을 바꾸지 못하면 화면이 가로로 넘친다.
  it('칩과 패널은 줄을 바꿔 글꼴 확대에서도 넘치지 않는다', () => {
    expect(rule('.ub-action__chips')).toContain('flex-wrap: wrap');
    expect(rule('.ub-turn')).toContain('flex-wrap: wrap');
  });

  // 놋색 고리는 한지 위에서 1.3:1이라 안 보인다(대비는 tokens.test.ts).
  it('고른 칩은 색만이 아니라 두꺼운 짙은 주홍 고리로 알린다', () => {
    const selected = rule(".ub-chip[aria-pressed='true']");
    expect(selected).toContain('var(--color-red-deep)');
    expect(selected).toMatch(/border-width: [3-9]px|box-shadow/);
  });

  it('잠긴 칩은 눌릴 것처럼 보이지 않는다', () => {
    expect(rule('.ub-chip:disabled')).toContain('cursor: not-allowed');
  });

  it('결과 카드: 닉네임은 줄바꿈되고, 줄들은 좁은 화면에서 감긴다', () => {
    expect(rule('.ub-result__name')).toContain('overflow-wrap: anywhere');
    expect(rule('.ub-result__actions')).toContain('flex-wrap: wrap');
    expect(rule('.ub-result__player')).toContain('flex-wrap: wrap');
  });

  it('결과 카드: 목록 한 줄에 맞게 학교 와펜을 줄인다(기본 4rem은 크다)', () => {
    const badge = rule('.ub-result__player .ub-school-badge');
    expect(badge).toContain('--patch-size: 2.5rem');
    expect(badge).toContain('width: 2.5rem');
    expect(badge).toContain('height: 2.5rem');
  });

  it('결과 카드: 이긴 쪽은 금색 테두리(졸업장), 진 쪽은 차분한 테두리', () => {
    expect(rule('.ub-result--win')).toContain('var(--color-gold)');
    expect(rule('.ub-result--lose')).toContain('var(--color-border)');
  });

  it('던지기 연출은 아래 말의 클릭을 막지 않는다', () => {
    expect(rule('.ub-throw')).toContain('pointer-events: none');
    expect(rule('.ub-throw')).toContain('position: absolute');
    expect(rule('.ub-game__stage')).toContain('position: relative');
  });

  it('윷가락이 구르는 시간은 코드와 같다', () => {
    expect(rule('.ub-throw__stick--rolling')).toContain(`${ROLL_MS / 1000}s`);
  });

  it('진급 배너는 윷 카드와 함께 뜨면 위아래로 놓이고, 졸업반은 강조색이다', () => {
    expect(rule('.ub-throw')).toContain('gap: var(--space-2)');
    expect(rule('.ub-grade__next--senior')).toContain('color: var(--color-danger)');
    // 320px에서 윷 카드와 함께 떠도 판(288px) 안에 들어가도록, 작은 심볼을 글 옆에 둔다.
    expect(rule('.ub-grade')).toContain('display: flex');
    expect(rule('.ub-grade .ub-school-badge')).toContain('height: 2.5rem');
  });

  it('학사모 술은 어두운 학교 색이어도 흰 테로 드러난다', () => {
    expect(rule('.ub-caps__cord-edge')).toContain('stroke: var(--color-white)');
    expect(rule('.ub-caps__cord-edge')).toContain('stroke-width: 5');
    expect(rule('.ub-caps__knot')).toContain('stroke: var(--color-white)');
    // 테가 술 색을 먹지 않게 밑에 칠한다.
    expect(rule('.ub-caps__knot')).toContain('paint-order: stroke');
  });

  it('학사모 층은 누름을 막지 않고 화면을 넘치지 않는다', () => {
    expect(rule('.ub-caps')).toContain('position: fixed');
    expect(rule('.ub-caps')).toContain('overflow: hidden');
    expect(rule('.ub-caps')).toContain('pointer-events: none');
    expect(rule('.ub-caps__cap')).toContain('animation: ub-cap-toss 1.6s');
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.ub-caps \{\s*display: none;/);
  });
});
