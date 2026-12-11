/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/features/ranking/ranking.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

describe('랭킹 CSS의 약속', () => {
  it('색은 토큰으로만 쓴다', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('긴 학교·닉네임은 줄을 바꿔 줄 안에 머문다', () => {
    const body = rule('.ub-ranking__name');
    expect(body).toContain('min-width: 0');
    expect(body).toContain('overflow-wrap: anywhere');
  });

  it('내 줄은 색뿐 아니라 테두리로도 구분한다', () => {
    expect(rule(".ub-ranking__row[aria-current='true']")).toContain('border');
  });

  it('현재 탭은 색뿐 아니라 굵기와 밑줄로도 구분한다', () => {
    const body = rule(".ub-ranking__tab[aria-current='page']");
    expect(body).toContain('font-weight');
    expect(body).toContain('border-bottom-color');
  });

  it('목록은 불릿·기본 여백이 없다', () => {
    const body = rule('.ub-ranking__list');
    expect(body).toContain('list-style: none');
    expect(body).toContain('padding: 0');
  });
});
