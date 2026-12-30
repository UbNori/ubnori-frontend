# 나무 테마 1: 바탕과 공통 부품 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 모든 화면의 바탕·종이·버튼·입력·창·머리를 나무 테마로 바꾼다.

**Architecture:** 색은 `tokens.css`에서 바꾼다. 화면 바탕은 어두운 마루이고, 각 화면의 `.ub-page`는 그 위에 놓인 한지 한 장이 된다(화면 CSS를 하나씩 고치지 않아도 글자가 읽힌다). 머리와 버튼은 공용 CSS만 바꾼다.

**Tech Stack:** React 19, TypeScript, CSS 변수, 정적 SVG, Vitest 5 + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-30-wood-theme-design.md` (이 계획은 §7의 1번 PR)

## Global Constraints

- 색 값은 `src/styles/tokens.css`에만 둔다. CSS에서는 `var(--...)`로만 쓴다(정적 SVG 파일 안의 색은 예외).
- 글자 대비 4.5:1, 큰 글씨·입력 테두리·초점 테두리 3:1 이상. `tokens.test.ts`가 지킨다.
- 주요 버튼(`primary`·`brand`)은 학교와 상관없이 단청 주홍이다. 학교 색은 교표·와펜, 말, 명패, "내 학교" 표시, 머리 아래 끈에만 쓴다.
- 살아 있는 화면에 `feTurbulence` 등 SVG 필터를 걸지 않는다. 나무 SVG 파일은 하나에 10KB 이하.
- 누르는 크기 2.75rem 이상. 화면낭독기가 읽는 이름과 문구는 바꾸지 않는다.
- 새 의존성 없음. 서버 변경 없음. 윱놀이 로고·앱 아이콘·공유 그림 변경 없음.
- 교표는 보이지 않는다(상표권 확인 전). 임시 아이콘은 학교 색 원 + 약칭 첫 글자.
- 주석·커밋 메시지는 한국어. 커밋 메시지에 attribution 줄을 넣지 않는다.

## Review Focus

1. 마루(어두운 바탕) 위에 직접 놓이는 것: 로딩 화면·스피너, 학적 인증 화면 아래의 탈퇴 글자 버튼. 어두운 글자가 남으면 안 보인다.
2. `body`에 붙는 창(`Modal`): 바탕의 크림 글자색을 물려받으면 한지 위에서 안 보인다.
3. 320px 폭: 종이 여백이 늘어 내용 폭이 줄면 로비·랭킹의 학교 이름이 다시 꺾인다(PR #83에서 고친 것). 내용 폭은 지금과 같은 288px이어야 한다.
4. 화면 끝까지 채우던 첫 화면 마무리 판: 종이 여백이 바뀌면 옆으로 넘치거나 둥근 모서리 밖으로 삐져나온다.
5. 흰색 기준으로 고른 학교 색 테두리: 한지 위에서는 대비가 3:1 아래로 떨어질 수 있다.

---

## 파일 구조

- 새로: `src/assets/wood/floor.svg`(마루 널), `src/assets/wood/grain.svg`(나뭇결, 투명 바탕), `src/styles/woodThemeCss.test.ts`(테마의 CSS 약속)
- 수정: `src/styles/tokens.css`·`tokens.test.ts`·`base.css`, `src/shared/theme/schoolColor.ts`·`.test.ts`, `src/shared/ui/ui.css`·`jacket.css`·`JacketHeader.tsx`·`jacketHeader.test.tsx`, `features/auth/withdraw.css`, `features/mypage/mypage.css`, `features/game/play/play.css`, `features/landing/landing.css`, `index.html`, `docs/brand.md`, 설계 문서의 색표

---

### Task 1: 교표 끄고 임시 아이콘

**Files:**
- Create: `src/features/university/symbolSrc.ts`, `src/features/university/symbolSrc.test.ts`
- Modify: `src/shared/config/env.ts`·`.test.ts`, `src/features/university/SchoolBadge.tsx`, `src/features/game/board/PieceMarker.tsx`, `src/features/landing/RulesSection.tsx`·`FeaturesSection.tsx`(교표라고 적은 문구), 교표 그림을 확인하던 테스트

**Interfaces:**
- Produces: `Env.showSchoolSymbols: boolean`(`VITE_SHOW_SCHOOL_SYMBOLS === 'true'`일 때만 참). `symbolSrc(symbolUrl: string | null): string | null` — 켜져 있고 주소가 있으면 `env.apiBaseUrl`을 붙인 주소, 아니면 null.

- [ ] **Step 1: 실패하는 테스트**

```ts
it('기본은 교표를 쓰지 않는다', () => {
  expect(parseEnv({ DEV: true }).showSchoolSymbols).toBe(false);
  expect(symbolSrc('/api/universities/1/symbol?v=a')).toBeNull();
});

it('설정으로 켜면 API 주소를 붙인다', () => {
  env.showSchoolSymbols = true; // 테스트 뒤에 false로 되돌린다
  expect(symbolSrc('/api/universities/1/symbol?v=a')).toBe(`${env.apiBaseUrl}/api/universities/1/symbol?v=a`);
  expect(symbolSrc(null)).toBeNull();
});
```

`schoolBadge.test.tsx`와 `pieceMarker.test.tsx`에는 "교표 주소가 있어도 첫 글자 아이콘을 보인다"를 더하고, 기존의 그림 테스트는 `showSchoolSymbols`를 켠 묶음으로 옮긴다.

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/features/university src/shared/config src/features/game/board` / Expected: FAIL
- [ ] **Step 3: 구현** — 두 컴포넌트는 `symbolSrc(...)`만 쓴다. 문구: "우리 학교 심볼 말 4마리가" → "우리 학교 말 4마리가", "말은 우리 학교 심볼이에요." → "말은 우리 학교 색을 입어요."
- [ ] **Step 4: 전체 테스트** — Run: `npx vitest run` / Expected: PASS
- [ ] **Step 5: 커밋** — `fix: 교표 대신 임시 아이콘(상표권 확인 전까지)`

---

### Task 2: 색 토큰

**Files:**
- Modify: `src/styles/tokens.css`, `src/styles/tokens.test.ts`, `src/shared/theme/schoolColor.ts`, `src/shared/theme/schoolColor.test.ts`, `docs/superpowers/specs/2026-12-30-wood-theme-design.md`

**Interfaces:**
- Produces: 아래 CSS 변수. `accentOnSurface(color: string): string`(`accentOnWhite`를 대신함. 3:1 미만이거나 형식이 틀리면 남색), `export const SURFACE = '#f4e9ce'`.

바꾸거나 새로 두는 값(여기 없는 토큰은 그대로):

| 변수 | 값 |
| --- | --- |
| `--color-floor` (새) | `#2b1a0f` |
| `--color-wood` / `--color-wood-dark` (새) | `#6b4222` / `#47290f` |
| `--color-wood-light` / `--color-wood-mid` (새) | `#f6d79f` / `#d29a57` |
| `--color-on-wood` / `--color-on-wood-muted` (새) | `#fff4dc` / `#e9cfa2` |
| `--color-red` / `--color-red-deep` (새) | `#c63c26` / `#a52817` |
| `--color-bg` | `#e6d2a6` (화면 내용이 놓이는 종이) |
| `--color-surface` / `--color-surface-muted` | `#f4e9ce` / `#ecddb9` |
| `--color-border` / `--color-border-input` | `#cdb482` / `#7d5f32` |
| `--color-text` / `--color-text-muted` | `#2a1608` / `#5e4528` |
| `--color-disabled-bg` / `--color-disabled-text` | `#d8c7a3` / `#5e4528` |
| `--color-backdrop` | `rgb(20 10 3 / 0.62)` |
| `--color-danger` / `--color-danger-soft` | `#9e200c` / `#f6ded3` |
| `--color-success` / `--color-success-soft` | `#15673a` / `#dfeccf` |
| `--color-info` / `--color-info-soft` | `var(--color-text)` / `var(--color-surface)` |
| `--color-warning` / `--color-warning-soft` | `#80570a` / `#f8e7b8` |
| `--school-primary-soft` | `#dcc38e` |
| `--shadow-md` / `--shadow-lg` | `0 4px 16px rgb(20 10 3 / 0.28)` / `0 12px 40px rgb(20 10 3 / 0.45)` |

`--color-hem-navy`, `--color-hem-vermilion`은 쓰는 곳이 없어지면 지운다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`tokens.test.ts`의 대비 표에 다음 줄을 더한다.

```ts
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
```

`schoolColor.test.ts`의 `accentOnWhite` 테스트를 `accentOnSurface`로 바꾸고, 흰색에서는 3:1을 넘지만 한지에서는 못 넘는 색을 하나 더한다.

```ts
expect(accentOnSurface('#C1272D')).toBe('#C1272D');
expect(accentOnSurface('#ffd400')).toBe('#14213d');
expect(accentOnSurface('#949494')).toBe('#14213d'); // 흰색 3.03:1, 한지 2.5:1
// 여러 색에 대해: contrastRatio(accentOnSurface(color), '#f4e9ce') >= 3
```

`tokens.test.ts`에 `SURFACE`가 토큰과 같은지 보는 테스트를 더한다.

```ts
it('학교 색 판단에 쓰는 종이 색은 --color-surface와 같다', () => {
  expect(SURFACE).toBe(token('--color-surface'));
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/styles/tokens.test.ts src/shared/theme`
Expected: FAIL (`토큰이 없다: --color-floor`, `accentOnSurface` 없음)

- [ ] **Step 3: 토큰 값을 바꾸고 `accentOnSurface`를 만든다**

`schoolThemeVars`의 `--school-accent`가 새 함수를 쓴다. `token()`이 `var()`를 따라가므로 `--color-info`는 `var(--color-text)`로 적어도 된다. 설계 문서의 색표도 위 값으로 맞춘다(한지 위 구분: 종이 `#E6D2A6`, 카드 `#F4E9CE`, 입력 테두리 `#7D5F32`).

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/styles src/shared/theme`
Expected: PASS

- [ ] **Step 5: 커밋**

`feat: 나무 테마 색 토큰`

---

### Task 3: 마루, 종이, 마루 위의 것들

**Files:**
- Create: `src/assets/wood/floor.svg`, `src/assets/wood/grain.svg`, `src/styles/woodThemeCss.test.ts`
- Modify: `src/styles/base.css`, `src/shared/ui/ui.css`, `src/features/auth/withdraw.css`, `src/features/mypage/mypage.css`, `src/features/landing/landing.css`

**Interfaces:**
- Consumes: Task 2의 토큰.
- Produces: `.ub-page`의 옆 여백 변수 `--page-pad`(좁은 화면 `var(--space-3)`, 40rem부터 `var(--space-6)`). `floor.svg`는 배경 반복 타일, `grain.svg`는 투명 바탕의 결(어느 나무색 위에든 겹쳐 쓴다).

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`woodThemeCss.test.ts`, `spinnerCss.test.ts`처럼 `readFileSync`로 읽는다. 도우미 `rule(css, selector)`는 그 선택자의 첫 규칙 본문을 돌려주고, 없으면 던진다)

```ts
it('화면 바탕은 마루 널이고, 바탕 글자는 나무 위 글자색이다', () => {
  expect(rule(base, 'body')).toMatch(/background: var\(--color-floor\) url\('\.\.\/assets\/wood\/floor\.svg'\)/);
  expect(rule(base, 'body')).toMatch(/color: var\(--color-on-wood\);/);
});

it('화면 내용은 종이 한 장 위에 놓이고 글자는 먹색이다', () => {
  expect(rule(ui, '.ub-page')).toMatch(/background: var\(--color-bg\);/);
  expect(rule(ui, '.ub-page')).toMatch(/color: var\(--color-text\);/);
});

it('좁은 화면의 내용 폭은 그대로다(바깥 여백 + 안 여백 = 1rem)', () => {
  expect(rule(ui, '.ub-page')).toContain('width: calc(100% - 2 * var(--space-1));');
  expect(rule(ui, '.ub-page')).toContain('--page-pad: var(--space-3);');
});

it('body에 붙는 창은 바탕의 크림 글자를 물려받지 않는다', () => {
  expect(rule(ui, '.ub-modal')).toMatch(/color: var\(--color-text\);/);
});

it('마루 위에도 종이 위에도 놓이는 로딩은 그 자리의 글자색을 쓴다', () => {
  expect(rule(ui, '.ub-loading-screen')).toContain('color: inherit;');
  expect(rule(ui, '.ub-spinner--md')).toContain('color: inherit;');
});

it('종이 밖에 있는 탈퇴 글자 버튼은 마루에서 보이는 색이다', () => {
  expect(rule(withdraw, '.ub-page.onb-withdraw')).toContain('background: none;');
  expect(rule(withdraw, '.ub-page.onb-withdraw .ub-withdraw')).toContain('color: var(--color-on-wood-muted);');
});

it('종이 밖에서는 초점 테두리가 놋색이다', () => {
  expect(rule(withdraw, '.ub-page.onb-withdraw :focus-visible')).toContain('outline-color: var(--color-gold);');
});

it('한지 위의 이긴 판 글자는 짙은 주홍이다', () => {
  expect(rule(mypage, '.ub-me__result--win')).toContain('color: var(--color-red-deep);');
});

it('첫 화면 마무리 판은 종이 여백만큼만 밖으로 나가고 모서리를 따른다', () => {
  expect(rule(landing, '.landing-closing')).toContain('margin: 0 calc(var(--page-pad) * -1) calc(var(--space-6) * -1);');
  expect(rule(landing, '.landing-closing')).toContain('border-radius: 0 0 var(--radius-lg) var(--radius-lg);');
});

it.each(['floor.svg', 'grain.svg'])('%s는 작고 필터를 쓰지 않는다', (name) => {
  expect(statSync(resolve(wood, name)).size).toBeLessThanOrEqual(10_240);
  expect(readFileSync(resolve(wood, name), 'utf8')).not.toMatch(/<filter|feTurbulence/);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/styles/woodThemeCss.test.ts`
Expected: FAIL (파일 없음, 규칙 불일치)

- [ ] **Step 3: SVG 두 개를 만들고 CSS를 바꾼다**

- `floor.svg`: 320×320, 세로 널 5장(`#2b1a0f`~`#3a2314`), 이음매 `#0e0805`, 가는 결 몇 줄. 위아래가 이어지게.
- `grain.svg`: 320×160, 투명 바탕, 가로로 흐르는 반투명 결 선.
- `.ub-page`: `--page-pad`, `width: calc(100% - 2 * var(--space-1))`, `margin: var(--space-2) auto`, `padding-inline: var(--page-pad)`, `border-radius: var(--radius-lg)`, `background`, `color`, `box-shadow: var(--shadow-lg)`. 40rem부터 `--page-pad: var(--space-6)`, `width: calc(100% - 2 * var(--space-4))`, `margin-block: var(--space-4)`. 지금 둘로 나뉜 `.ub-page` 규칙은 하나로 합친다.
- `max-width`는 지금 값 그대로(`--container-wide`, `--container-narrow`).
- `.landing-closing`의 40rem 이상 규칙에 옆 여백이 따로 있으면 같은 방식(`--page-pad`)으로 맞춘다.
- `.ub-page.onb-withdraw`는 종이 없이 마루에 둔다(`background: none; box-shadow: none`). 그 안의 글자 버튼과 초점 테두리는 마루용 색.
- `.ub-me__result--win`: `var(--color-red-deep)`(주홍은 한지 위에서 3.05:1이라 빠듯하다).
- `body`: `min-height: 100vh`를 두어 내용이 짧아도 마루가 화면을 채운다.

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/styles src/shared/ui`
Expected: PASS

- [ ] **Step 5: 커밋**

`feat: 마루 바탕과 한지 화면`

---

### Task 4: 버튼, 입력, 창

**Files:**
- Modify: `src/shared/ui/ui.css`, `src/features/auth/withdraw.css`, `src/features/mypage/mypage.css`, `src/features/game/play/play.css`, `src/styles/woodThemeCss.test.ts`

**Interfaces:**
- Consumes: Task 2의 토큰, Task 3의 `rule()` 도우미와 `grain.svg`.
- Produces: 버튼 모양 규칙(`.ub-btn--primary`, `--brand`, `--secondary`, `--danger`, `:disabled`). 클래스 이름과 `Button`·`ButtonLink`의 props는 그대로.

- [ ] **Step 1: 실패하는 테스트를 더한다**

```ts
it('주요 버튼은 학교 색이 아니라 단청 주홍이고 놋 테를 두른다', () => {
  const body = rule(ui, '.ub-btn--primary,\n.ub-btn--brand');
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

it('누를 수 없는 버튼은 결 무늬도 두께도 없다', () => {
  const body = rule(ui, '.ub-btn:disabled');
  expect(body).toContain('background: var(--color-disabled-bg);');
  expect(body).toContain('box-shadow: none;');
});

it.each([
  [withdraw, '.ub-btn.ub-withdraw'],
  [mypage, '.ub-btn.ub-me__report'],
  [play, '.ub-btn.ub-result__report'],
])('글자 버튼은 패의 두께를 물려받지 않는다', (css, selector) => {
  expect(rule(css, selector)).toContain('box-shadow: none;');
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/styles/woodThemeCss.test.ts`
Expected: FAIL

- [ ] **Step 3: CSS를 바꾼다**

- `primary`·`brand`: `linear-gradient(var(--color-red), var(--color-red-deep))`, 안쪽 놋 고리(`inset 0 0 0 2px var(--color-gold)`)와 아래 두께(`0 4px 0` 더 짙은 주홍, `color-mix`). `:hover`의 밝기 규칙은 그대로.
- `secondary`: `linear-gradient(var(--color-wood-light), var(--color-wood-mid))`, 테두리 `var(--color-wood)`, 아래 두께 `var(--color-wood-dark)`.
- `danger`: `var(--color-danger)` 바탕, `var(--color-on-wood)` 글자, 아래 두께.
- 누르는 동안(`:active:not(:disabled)`) `translate: 0 2px`.
- 고대비 모드(`forced-colors: active`): `.ub-btn`에 `border-color: ButtonText`.
- 글자 버튼 3곳에 `box-shadow: none`.
- `.ub-field__input`: `box-shadow: inset 0 2px 4px rgb(20 10 3 / 0.18)`(오류·초점 모양은 그대로).
- `.ub-check__input`: `accent-color: var(--color-red-deep)`.
- `.ub-modal`: `color: var(--color-text)`, `border: 3px solid var(--color-wood)`.
- `.ub-toast`: 모든 종류에 `border: 1px solid var(--color-wood)`.

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/styles src/shared/ui`
Expected: PASS

- [ ] **Step 5: 커밋**

`feat: 버튼·입력·창을 나무 패와 한지로`

---

### Task 5: 현판 머리

**Files:**
- Modify: `src/shared/ui/jacket.css`, `src/shared/ui/JacketHeader.tsx`, `src/shared/ui/jacketHeader.test.tsx`, `src/features/landing/landing.css`(머리 안 초점 테두리가 있으면), `src/styles/woodThemeCss.test.ts`

**Interfaces:**
- Consumes: Task 2의 토큰, Task 3의 `grain.svg`.
- Produces: `JacketHeader`의 props는 그대로. 언제나 흰 로고. 학교 색을 주면 `ub-jacket--school`과 `--school-primary` 변수(끈에만 쓴다). `ub-jacket--light`는 없앤다.

- [ ] **Step 1: 테스트를 새 약속으로 바꾼다**

`jacketHeader.test.tsx`의 학교 색 두 테스트를 이렇게 바꾼다.

```ts
it.each(['#C1272D', '#ffd700'])('학교 색(%s)을 주어도 흰 로고를 쓰고, 색은 끈에만 넘긴다', (color) => {
  show(<JacketHeader title="t" schoolColor={color} />);
  const header = screen.getByRole('banner');

  expect(header).toHaveClass('ub-jacket--school');
  expect(header).not.toHaveClass('ub-jacket--light');
  expect(header.style.getPropertyValue('--school-primary')).toBe(color);
  expect(logo()).toHaveAttribute('src', whiteLogo);
});
```

`woodThemeCss.test.ts`에 더한다.

```ts
it('머리는 나무 현판이고 학교 색은 끈에만 쓴다', () => {
  expect(rule(jacket, '.ub-jacket')).toContain("url('../../assets/wood/grain.svg')");
  expect(rule(jacket, '.ub-jacket')).toContain('var(--color-wood)');
  expect(rule(jacket, '.ub-jacket')).toContain('color: var(--color-on-wood);');
  expect(rule(jacket, '.ub-jacket--school .ub-jacket__hem')).toContain('var(--school-primary)');
  expect(jacket.match(/--school-primary/g)).toHaveLength(1);
});

it('머리 위의 초점 테두리는 놋색이다', () => {
  expect(rule(jacket, '.ub-jacket :focus-visible')).toContain('outline-color: var(--color-gold);');
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/shared/ui/jacketHeader.test.tsx src/styles/woodThemeCss.test.ts`
Expected: FAIL

- [ ] **Step 3: 머리를 바꾼다**

- `.ub-jacket`: `linear-gradient(var(--color-wood), var(--color-wood-dark))` 위에 `grain.svg`. `.ub-jacket--school`의 바탕 규칙과 `--light` 규칙은 지운다.
- 끈(`.ub-jacket__hem`, 높이 0.6875rem): 기본은 놋·짙은 나무·주홍 줄, 학교는 `on-wood` 2px, `school-primary` 7px, `on-wood` 2px.
- `JacketHeader.tsx`: `lightText`와 `navyLogo`를 없애고 주석을 새 모양에 맞춘다. 이 파일 밖에서 `readableTextOn`을 쓰는 곳은 그대로 둔다.

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/shared/ui src/styles`
Expected: PASS

- [ ] **Step 5: 커밋**

`feat: 화면 머리를 나무 현판으로`

---

### Task 6: 마무리와 전체 확인

**Files:**
- Modify: `index.html`, `docs/brand.md`, `src/styles/tokens.css`(안 쓰는 토큰 삭제), `src/styles/woodThemeCss.test.ts`

**Interfaces:**
- Consumes: Task 1~5.

- [ ] **Step 1: 실패하는 테스트를 더한다**

```ts
it('브라우저 주소창 색은 마루 색이다', () => {
  expect(html).toContain('<meta name="theme-color" content="#2B1A0F" />');
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/styles/woodThemeCss.test.ts`
Expected: FAIL (`#14213D`)

- [ ] **Step 3: 값을 바꾸고 문서를 맞춘다**

`index.html`의 `theme-color`를 바꾼다. `docs/brand.md`의 색상 절은 "로고·아이콘 색(남색·주홍·금색, 그대로)"과 "화면 색(나무 테마, 기준은 tokens.css)"으로 나눈다. `grep -rn "color-hem-" src`가 비면 두 토큰을 지운다.

- [ ] **Step 4: 전체 검사**

Run: `npm run check`
Expected: 모두 통과

- [ ] **Step 5: 커밋**

`feat: 주소창 색과 브랜드 문서를 나무 테마에 맞춤`

---

## 마지막 확인 (눈으로)

임시 서버와 예시 데이터로 첫 화면·로그인·가입·학교 인증·로비·랭킹·마이페이지·게임·오류 화면을 320px, 390px, 1024px에서 본다.

- 어두운 바탕에 어두운 글자가 남은 곳이 없다.
- 가로 넘침이 없다(`scrollWidth === clientWidth`).
- 320px 로비·랭킹에서 학교 이름이 꺾이지 않는다.
- 로그인 상태 확인 로딩, 탈퇴 창, 탈퇴 글자 버튼이 보인다.

확인하지 못하는 것: 실제 휴대폰, 화면낭독기, 고대비 모드.
