/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/features/university/university.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

// jsdom은 CSS 배치를 계산하지 못해서, 되돌리기 쉬운 약속을 CSS 글자로 지킨다.
describe('학교 배지 CSS의 약속', () => {
  // 원으로 자르면 대부분의 심볼이 잘린다. 여백이 모서리 반지름 이상이어야 그림이 잘리지 않는다.
  it('심볼은 흰 바탕에 통째로 놓고, 여백과 모서리 반지름이 같다', () => {
    const symbol = rule('.ub-school-badge--symbol');
    expect(symbol).toContain('object-fit: contain');
    expect(symbol).toContain('background: var(--color-white)');
    expect(symbol).toContain('padding: var(--space-1)');
    expect(symbol).toContain('border-radius: var(--space-1)');
  });
});
