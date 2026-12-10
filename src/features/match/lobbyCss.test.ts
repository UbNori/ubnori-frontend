/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/features/match/lobby.css'), 'utf8');

/** 줄 맨 앞에서 시작하는 `선택자 { … }` 규칙의 선언부. 없으면 오류. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const body = new RegExp(`^${escaped} \\{([^}]*)\\}`, 'm').exec(css)?.[1];
  if (body === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return body;
}

describe('로비 CSS의 약속', () => {
  it('색은 토큰으로만 쓴다', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('코드 입력칸은 16px 이상이라 iOS가 확대하지 않는다', () => {
    expect(rule('.ub-lobby__code-field .ub-field__input')).toMatch(
      /font-size: var\(--text-(md|lg|xl)\)/,
    );
  });

  it('큰 코드는 글자 사이를 띄우고 줄을 바꾸지 않는다', () => {
    const body = rule('.ub-room__code');
    expect(body).toContain('letter-spacing');
    expect(body).toContain('overflow-wrap: anywhere');
  });

  it('입장 줄은 좁은 화면에서 줄을 바꾼다', () => {
    expect(rule('.ub-lobby__join')).toContain('flex-wrap: wrap');
  });

  it('버튼 줄은 누르기 쉬운 높이다', () => {
    expect(rule('.ub-lobby__actions .ub-btn')).toContain('min-height: 3.25rem');
  });

  it('넓은 화면(40rem 이상)에서는 액션을 가로로 놓는다', () => {
    const media = /@media \(min-width: 40rem\) \{([\s\S]*?)\n\}/.exec(css)?.[1];
    expect(media).toBeDefined();
    expect(media).toContain('.ub-lobby__actions');
    expect(media).toContain('flex-direction: row');
  });
});
