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
  it('좁은 화면에서는 교표를 줄여 이름 자리를 남기고, 넓은 화면에서는 그대로 둔다', () => {
    expect(rule('.ub-lobby__top-row')).toContain('--list-badge: 2.75rem');
    const badge = rule('.ub-lobby__top-row .ub-school-badge');
    expect(badge).toContain('width: var(--list-badge)');
    expect(badge).toContain('height: var(--list-badge)');
    // 심볼이 없는 학교의 와펜은 자기 크기 변수를 따로 쓴다.
    expect(badge).toContain('--patch-size: var(--list-badge)');
    expect(css).toMatch(
      /@media \(min-width: 40rem\) \{[^@]*?\.ub-lobby__top-row \{[^}]*--list-badge: 4rem/,
    );
  });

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
    // 글꼴을 키워 한 줄에 안 들어가면 5글자+1글자가 아니라 고르게 나눈다.
    expect(body).toContain('text-wrap: balance');
  });

  it('입장 줄은 좁은 화면에서 줄을 바꾼다', () => {
    expect(rule('.ub-lobby__join')).toContain('flex-wrap: wrap');
  });

  // 글꼴을 키우면 rem 기준 폭이 커진다. 줄어들 수 없으면 좁은 화면에서 가로로 넘친다.
  it('코드 입력칸은 칸 폭 안으로 줄어들 수 있다', () => {
    expect(rule('.ub-lobby__code-field')).toContain('min-width: 0');
    expect(rule('.ub-lobby__code-field .ub-field__input')).toContain('width: 100%');
  });

  it('상대 이름 글은 긴 닉네임·학교 이름도 줄을 바꿔 카드 안에 머문다', () => {
    const body = rule('.ub-lobby__opponent-text');
    expect(body).toContain('min-width: 0');
    expect(body).toContain('overflow-wrap: anywhere');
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
