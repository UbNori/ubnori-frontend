/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/features/onboarding/onboarding.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

// jsdom은 CSS 배치를 계산하지 못해서, 되돌리기 쉬운 두 가지 약속을 CSS 글자로 지킨다.
describe('학적 인증 CSS의 약속', () => {
  // 관리자 심사 상세도 `onb-notice`를 쓴다. 노란 주의 모양은 증명서 안내만 쓰는 `onb-notice--warning`이다.
  it('기본 안내 상자는 노란 주의 색을 쓰지 않고, 주의 모양은 따로 있다', () => {
    expect(rule('.onb-notice')).not.toContain('warning');
    expect(rule('.onb-notice--warning')).toContain('var(--color-warning-soft)');
    expect(rule('.onb-notice--warning')).toContain('var(--color-warning)');
  });

  // 고른 학적 상태가 학교 색에 따라 흰 칸과 구별되지 않으면 안 된다(노랑은 흰색과 1.4:1).
  it('고른 학적 상태 칸은 학교 색이 아니라 남색 바탕에 흰 글자이고, 색 없이도 보이는 표시가 있다', () => {
    const chosen = rule('.onb-status__option:has(input:checked)');
    expect(chosen).toContain('background: var(--color-navy)');
    expect(chosen).toContain('color: var(--color-white)');
    expect(chosen).not.toContain('--school-');
    expect(rule('.onb-status__option:has(input:checked)::before')).toContain("content: '✓'");
  });
});
