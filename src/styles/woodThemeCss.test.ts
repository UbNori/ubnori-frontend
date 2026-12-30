/// <reference types="node" />
import { globSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const base = read('src/styles/base.css');
const ui = read('src/shared/ui/ui.css');
const withdraw = read('src/features/auth/withdraw.css');
const mypage = read('src/features/mypage/mypage.css');
const landing = read('src/features/landing/landing.css');
const play = read('src/features/game/play/play.css');
const jacket = read('src/shared/ui/jacket.css');
const html = read('index.html');
const wood = resolve(process.cwd(), 'src/assets/wood');

/** 그 선택자의 첫 규칙 본문(주석 제외). 없으면 던진다. */
function rule(css: string, selector: string): string {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  const found = new RegExp(`(?:^|[{}])\\s*${escaped}\\s*\\{([^{}]*)\\}`).exec(plain)?.[1];
  if (found === undefined) {
    throw new Error(`규칙이 없다: ${selector}`);
  }
  return found.replace(/\s+/g, ' ');
}

describe('마루와 종이', () => {
  it('화면 바탕은 마루 널이고, 바탕 글자는 나무 위 글자색이다', () => {
    expect(rule(base, 'body')).toContain(
      "background: var(--color-floor) url('../assets/wood/floor.svg');",
    );
    expect(rule(base, 'body')).toContain('color: var(--color-on-wood);');
    expect(rule(base, 'body')).toContain('min-height: 100vh;');
  });

  it('화면 내용은 종이 한 장 위에 놓이고 글자는 먹색이다', () => {
    expect(rule(ui, '.ub-page')).toContain('background: var(--color-bg);');
    expect(rule(ui, '.ub-page')).toContain('color: var(--color-text);');
  });

  it('좁은 화면의 내용 폭은 그대로다(바깥 여백 + 안 여백 = 1rem)', () => {
    expect(rule(ui, '.ub-page')).toContain('width: calc(100% - 2 * var(--space-1));');
    expect(rule(ui, '.ub-page')).toContain('--page-pad: var(--space-3);');
    expect(rule(ui, '.ub-page')).toContain('padding-inline: var(--page-pad);');
  });

  it('body에 붙는 창은 바탕의 크림 글자를 물려받지 않는다', () => {
    expect(rule(ui, '.ub-modal')).toContain('color: var(--color-text);');
  });

  it('마루 위에도 종이 위에도 놓이는 로딩은 그 자리의 글자색을 쓴다', () => {
    expect(rule(ui, '.ub-loading-screen')).toContain('color: inherit;');
    expect(rule(ui, '.ub-spinner--md')).toContain('color: inherit;');
  });

  it('종이 밖에 있는 탈퇴 글자 버튼은 마루에서 보이는 색이다', () => {
    expect(rule(withdraw, '.ub-page.onb-withdraw')).toContain('background: none;');
    expect(rule(withdraw, '.ub-page.onb-withdraw .ub-btn.ub-withdraw')).toContain(
      'color: var(--color-on-wood-muted);',
    );
  });

  it('종이 밖에서는 초점 테두리가 놋색이다', () => {
    expect(rule(withdraw, '.ub-page.onb-withdraw :focus-visible')).toContain(
      'outline-color: var(--color-gold);',
    );
  });

  it('한지 위의 이긴 판 글자는 짙은 주홍이다', () => {
    expect(rule(mypage, '.ub-me__result--win')).toContain('color: var(--color-red-deep);');
  });

  it('첫 화면 마무리 판은 종이 여백만큼만 밖으로 나가고 모서리를 따른다', () => {
    expect(rule(landing, '.landing-closing')).toContain(
      'margin: 0 calc(var(--page-pad) * -1) calc(var(--space-6) * -1);',
    );
    expect(rule(landing, '.landing-closing')).toContain(
      'border-radius: 0 0 var(--radius-lg) var(--radius-lg);',
    );
  });

  it.each(['floor.svg', 'grain.svg'])('%s는 작고 필터를 쓰지 않는다', (name) => {
    expect(statSync(resolve(wood, name)).size).toBeLessThanOrEqual(10_240);
    expect(readFileSync(resolve(wood, name), 'utf8')).not.toMatch(/<filter|feTurbulence/);
  });
});

describe('버튼·입력·창', () => {
  it('주요 버튼은 학교 색이 아니라 단청 주홍이고 놋 테를 두른다', () => {
    const body = rule(ui, '.ub-btn--primary, .ub-btn--brand');
    expect(body).toContain('var(--color-red)');
    expect(body).toContain('var(--color-red-deep)');
    expect(body).toContain('var(--color-gold)');
    expect(body).toContain('color: var(--color-on-wood);');
    expect(ui).not.toContain('--school-on-primary');
  });

  it('보조 버튼은 나무 패이고 글자는 먹색이다', () => {
    const body = rule(ui, '.ub-btn--secondary');
    expect(body).toContain('var(--color-wood-light)');
    expect(body).toContain('var(--color-wood-mid)');
    expect(body).toContain('color: var(--color-text);');
  });

  it('위험 버튼은 짙은 주홍에 크림 글자다', () => {
    const body = rule(ui, '.ub-btn--danger');
    expect(body).toContain('background: var(--color-danger);');
    expect(body).toContain('color: var(--color-on-wood);');
  });

  it('누를 수 없는 버튼은 결 무늬도 두께도 없다', () => {
    const body = rule(ui, '.ub-btn:disabled');
    expect(body).toContain('background: var(--color-disabled-bg);');
    expect(body).toContain('box-shadow: none;');
  });

  it('고대비 모드에서도 버튼 테두리가 보인다', () => {
    expect(ui).toMatch(
      /@media \(forced-colors: active\) \{\s*\.ub-btn \{\s*border-color: ButtonText;/,
    );
  });

  it.each([
    [withdraw, '.ub-btn.ub-withdraw'],
    [mypage, '.ub-btn.ub-me__report'],
    [play, '.ub-btn.ub-result__report'],
  ])('글자 버튼은 패의 두께를 물려받지 않는다', (css, selector) => {
    expect(rule(css, selector)).toContain('box-shadow: none;');
  });
});

describe('현판 머리', () => {
  it('나무 현판이고 학교 색은 끈에만 쓴다', () => {
    expect(rule(jacket, '.ub-jacket')).toContain("url('../../assets/wood/grain.svg')");
    expect(rule(jacket, '.ub-jacket')).toContain('var(--color-wood)');
    expect(rule(jacket, '.ub-jacket')).toContain('color: var(--color-on-wood);');
    expect(rule(jacket, '.ub-jacket--school .ub-jacket__hem')).toContain('var(--school-primary)');
    expect(jacket.match(/--school-primary/g)).toHaveLength(1);
  });

  it('머리 위의 초점 테두리는 놋색이다', () => {
    expect(rule(jacket, '.ub-jacket :focus-visible')).toContain(
      'outline-color: var(--color-gold);',
    );
  });
});

it('브라우저 주소창 색은 마루 색이다', () => {
  expect(html).toContain('<meta name="theme-color" content="#2B1A0F" />');
});

// 주홍 글자는 한지(카드 3.05:1, 종이 2.4:1) 위에서 흐리다. 글자에는 짙은 주홍(--color-red-deep)을 쓴다.
it('어느 화면도 옅은 주홍을 글자색으로 쓰지 않는다', () => {
  const found = globSync('src/**/*.css', { cwd: process.cwd() }).filter((path) =>
    /(?<![-\w])color: var\(--color-vermilion\)/.test(read(path)),
  );

  expect(found).toEqual([]);
});
