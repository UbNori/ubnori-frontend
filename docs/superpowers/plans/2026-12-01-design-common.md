# 과잠·와펜 공통 부품 구현 계획 (#51)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 이후 화면이 그대로 가져다 쓸 색·글꼴·버튼·과잠 머리·와펜 부품을 만들고, 앱 전체에 새 바탕을 입힌다.

**Architecture:** 값은 `src/styles/tokens.css` 한 곳에서 정하고 컴포넌트 CSS는 변수만 쓴다. 새 부품은 `src/shared/ui`에 두고, 기존 부품은 동작을 두고 모양만 바꾼다. 공통 머리는 새 머리 부품으로 바꾸되, 자체 머리가 있는 라우트에서는 감춘다.

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest, React Router 8, oxlint, prettier, `@fontsource/black-han-sans`, `@fontsource/ibm-plex-sans-kr` (둘 다 5.3.0, OFL-1.1)

**Spec:** `docs/superpowers/specs/2026-12-01-design-apply-design.md`

**Plan 범위:** 설계의 PR ①만 다룬다. ②~④는 각자 계획을 따로 쓴다.

## Global Constraints

- 색·글꼴·간격은 `tokens.css` 변수로만 쓴다. 컴포넌트 CSS에 색값을 직접 쓰지 않는다.
- 색: 남색 `#14213d`, 주홍 `#e4572e`, 금색 `#f2b134`, 바탕 `#e9ecf2`, 카드·입력 `#ffffff`, 옅은 글자 `#46516a`, 입력 테두리 `#7c879f`, 구분선 `#d5dae4`.
- 학교 색이 없을 때의 `--school-primary`는 **남색**. 주홍은 버튼 종류 `brand`(가입 전 화면)에서만, 19px 이상 굵은 글씨로 쓴다(대비 3.68:1).
- 대비: 글자 4.5:1, 큰 글씨·입력 테두리·초점 테두리 3:1.
- 제목 글꼴 Black Han Sans(400), 본문 IBM Plex Sans KR(400·500·700). **첫 화면에서 받는 글꼴이 600,000바이트를 넘으면 멈추고 사용자와 상의한다.**
- `word-break: keep-all`, `overflow-wrap: break-word`.
- 기능과 동작은 그대로다. 모바일 우선, 누르는 크기 최소 `--tap-size`(2.75rem), 입력 글자 16px 이상.
- 모든 머리에 첫 화면으로 가는 로고 링크(이름 "윱놀이 홈")가 있다.
- 커밋 메시지는 한국어, 끝에 `(#51)`. `Co-Authored-By` 등 attribution 줄을 넣지 않는다.

## Review Focus

1. **아주 밝은 학교 색**(`#ffd700`)의 머리: 흰 로고·흰 글자·흰 초점 테두리가 사라지면 안 된다. 남색으로 바뀌어야 한다. → Task 4
2. **틀리거나 빈 학교 색**(`''`, `'red'`, `'#fff'`): 깨지지 않고 남색 기본 모양이어야 한다. → Task 4, 5
3. **빈 이름이나 두 칸짜리 글자(이모지)** 로 시작하는 학교 약칭: 와펜에 깨진 글자 없이 한 글자 또는 `?`가 보여야 한다. → Task 5
4. **글꼴을 못 받는 환경**(차단, 느린 망): 글자는 기본 글꼴로 바로 보여야 한다. → Task 1
5. **360px 화면의 띄어쓰기 없는 긴 문자열**(닉네임, 이메일, 학교 이름): 가로 스크롤이 생기면 안 된다. → Task 6

## File Structure

| 파일 | 책임 |
| --- | --- |
| `src/styles/tokens.css` | 모든 색·글꼴·간격 값 |
| `src/styles/tokens.test.ts` (새) | 토큰 색 조합의 대비를 지킨다 |
| `src/styles/base.css` | 바탕, 글꼴, 줄바꿈, 초점 |
| `src/index.css` | 글꼴 CSS와 공통 CSS 불러오기 |
| `src/shared/ui/Button.tsx`, `ButtonLink.tsx` | `brand` 종류 추가 |
| `src/shared/ui/JacketHeader.tsx`, `jacket.css` (새) | 과잠 머리 |
| `src/shared/ui/SchoolPatch.tsx`, `patch.css` (새) | 와펜 |
| `src/shared/ui/ui.css` | 기존 부품 모양 |
| `src/app/RootLayout.tsx`, `src/app/routeHandle.ts` (새), `src/app/router.tsx` | 공통 머리를 과잠 모양으로, 자체 머리 라우트에서는 감춤 |
| `src/pages/PlaceholderPage.tsx` | 자리표시 화면의 새 머리 |
| `src/features/university/SchoolBadge.tsx`, `university.css` | 그림이 없으면 와펜 |

## 준비 (작업 시작 전 한 번)

- [ ] `git checkout main && git pull && git checkout -b feat/design-common`
- [ ] `npm ci && npm run check` → 모두 통과해야 시작한다. 테스트 개수를 적어 둔다.
- [ ] 설계 문서와 이 계획을 커밋한다: `docs: 과잠·와펜 디자인 적용 설계와 구현 계획 (#51)`

---

### Task 1: 글꼴 싣기와 크기 확인 (관문)

**Files:** Modify `package.json`, `package-lock.json`, `src/index.css`, `src/styles/tokens.css`, `src/styles/base.css`

**Interfaces:** Produces: CSS 변수 `--font-sans`(IBM Plex Sans KR + 지금의 대체 글꼴 목록), `--font-display`(`'Black Han Sans', var(--font-sans)`)

- [ ] **Step 1:** `npm install @fontsource/black-han-sans@5.3.0 @fontsource/ibm-plex-sans-kr@5.3.0`
- [ ] **Step 2:** `src/index.css` 맨 위에서 `black-han-sans/400.css`, `ibm-plex-sans-kr/400.css`·`500.css`·`700.css`를 불러온다. 위 두 변수를 정하고, `body`는 `--font-sans`, `h1, h2`는 `--font-display`와 `font-weight: 400`을 쓴다.
- [ ] **Step 3 (Review Focus 4):** `grep -L "font-display: swap" node_modules/@fontsource/{black-han-sans/400,ibm-plex-sans-kr/400,ibm-plex-sans-kr/500,ibm-plex-sans-kr/700}.css` → 출력이 **없어야** 한다. 같은 파일에 `unicode-range`가 있는지도 확인한다(필요한 글자 묶음만 받는 근거).
- [ ] **Step 4 (관문):** 개발 서버(launch.json의 `ubnori-frontend`)로 첫 화면을 캐시 없이 열고 아래를 실행한다. 스크롤을 끝까지 내린 뒤 잰다.

```js
await document.fonts.ready;
performance.getEntriesByType('resource')
  .filter((r) => /\.woff2?($|\?)/.test(r.name))
  .reduce((a, r) => ({ files: a.files + 1, bytes: a.bytes + r.encodedBodySize }), { files: 0, bytes: 0 });
```

통과 기준: `files > 0`이고 `bytes <= 600000`. **넘으면 커밋하지 말고 멈춰** 측정값과 대안(본문 두께 줄이기, 제목 글꼴만 적용)을 사용자에게 보인다. 측정값은 PR 본문에 적는다.
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 제목·본문 글꼴을 앱에 포함 (#51)`

---

### Task 2: 색 토큰, 대비 테스트, 줄바꿈

**Files:** Modify `src/styles/tokens.css`, `base.css`, 그리고 `--color-bg`·`--color-surface`를 쓰는 CSS(`ui.css`, `landing.css`, `onboarding.css`, `admin.css`) · Test `src/styles/tokens.test.ts` · Modify `src/features/onboarding/SchoolStep.tsx`, `schoolStep.test.tsx`

**Interfaces:** Produces: `--color-bg`(바탕), `--color-surface`(카드·입력 = 흰색), `--color-surface-muted`(`#f6f7fa`), `--color-border`, `--color-border-input`, `--color-disabled-bg`(`#c9d0de`), `--color-disabled-text`(`#46516a`), `--color-backdrop`(`rgb(20 33 61 / 0.55)`), `--color-hem-navy`(`#070d1c`), `--color-hem-vermilion`(`#a93a1c`), `--color-info-soft`(`#ffffff`), `--school-primary-soft` 기본 `#e8ebf3`

- [ ] **Step 1: 실패하는 테스트.** 파일 첫 줄에 `/// <reference types="node" />`를 두고 `readFileSync(resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8')`로 읽는다. `token(name: string): string`은 `--name: 값;`을 찾고 `var(--x)`는 따라가 `#rrggbb`를 돌려준다. 대비는 `contrastRatio`(`@/shared/theme/schoolColor`)로 잰다.

```ts
it.each([
  ['--color-text', '--color-bg', 4.5],
  ['--color-text-muted', '--color-bg', 4.5],
  ['--color-text-muted', '--color-surface', 4.5],
  ['--color-white', '--color-navy', 4.5],
  ['--color-gold', '--color-navy', 4.5],
  ['--color-white', '--color-vermilion', 3],
  ['--color-danger', '--color-bg', 4.5],
  ['--color-danger', '--color-danger-soft', 4.5],
  ['--color-success', '--color-success-soft', 4.5],
  ['--color-info', '--color-info-soft', 4.5],
  ['--color-disabled-text', '--color-disabled-bg', 4.5],
  ['--color-border-input', '--color-surface', 3],
  ['--color-border-input', '--color-bg', 3],
  ['--school-on-primary', '--school-primary', 4.5],
  ['--school-focus', '--color-bg', 3],
])('%s / %s 대비는 %s:1 이상이다', (fg, bg, min) => {
  expect(contrastRatio(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
});

it('학교 색이 없으면 남색을 쓴다', () => {
  expect(token('--school-primary')).toBe('#14213d');
});
```

- [ ] **Step 2:** `npx vitest run src/styles/tokens.test.ts` → 없는 토큰과 "남색을 쓴다"에서 FAIL
- [ ] **Step 3:** 토큰을 위 값으로 고친다. 틀린 주석 "대비가 4.2:1"을 "3.68:1"로 고친다. 지금 `--color-bg`를 카드·입력·창·보조 버튼 바탕으로 쓰는 곳은 `--color-surface`로, 지금 `--color-surface`를 쓰는 곳은 `--color-surface-muted`로 바꾼다(`body`만 `--color-bg`). 입력 테두리(`.ub-field__input`)는 `--color-border-input`. `base.css`의 `body`에 `word-break: keep-all; overflow-wrap: break-word;`. `ui.css`의 `rgb(20 33 61 / 0.55)`는 `--color-backdrop`.
- [ ] **Step 4:** `SchoolStep.tsx`의 `'#e4572e'`를 `''`로 바꾼다(고르기 전에는 토큰 기본값). `schoolStep.test.tsx`의 고르기 전 기대값을 `'#e4572e'`에서 `''`로 바꾼다.
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 과잠 색 토큰과 대비 검사, 한글 줄바꿈 (#51)`

---

### Task 3: 버튼

**Files:** Modify `src/shared/ui/Button.tsx`, `ButtonLink.tsx`, `ui.css`, `src/features/auth/SignupForm.tsx`, `LoginForm.tsx`, `src/features/landing/HeroSection.tsx`, `ClosingSection.tsx` · Test `src/shared/ui/ui.test.tsx`

**Interfaces:** Produces: `Button`의 `variant?: 'primary' | 'brand' | 'secondary' | 'danger'`, `ButtonLink`의 `variant?: 'primary' | 'brand' | 'secondary'` (기본 `primary`)

- [ ] **Step 1: 실패하는 테스트**

```tsx
it('brand 종류는 가입 전 화면용 모양을 쓴다', () => {
  render(<Button variant="brand">가입하기</Button>);

  expect(screen.getByRole('button', { name: '가입하기' })).toHaveClass('ub-btn', 'ub-btn--brand');
});
```

`src/features/landing/landing.test.tsx`의 "비회원에게는 가입과 로그인으로 가는 링크" 테스트에, 이름이 "가입하고 시작하기"인 모든 링크가 `ub-btn--brand` 클래스를 갖는다는 확인을 더한다.

- [ ] **Step 2:** `npx vitest run src/shared/ui src/features/landing` → FAIL (타입 오류는 `npm run typecheck`에서도 확인)
- [ ] **Step 3:** 종류를 추가하고 CSS를 쓴다. 모든 채운 버튼은 아래 4px 그림자(`box-shadow: 0 4px 0 …`)를 갖는다: `primary`는 `--school-primary` 바탕에 `color-mix(in srgb, var(--school-primary) 55%, black)` 그림자, `brand`는 주홍 바탕에 `--color-hem-vermilion`, `danger`는 위험 색에 같은 `color-mix`. `secondary`는 그림자 없음. 비활성은 투명도 대신 `--color-disabled-bg`/`--color-disabled-text`, 그림자 없음. 글자 크기 1.1875rem 규칙은 유지한다.
- [ ] **Step 4:** 가입 전 화면의 주요 버튼 네 곳(가입 제출, 로그인 제출, 첫 화면 가입 링크, 마무리 구역 가입 링크)에 `variant="brand"`를 준다. 로그인한 사람의 링크는 `primary` 그대로.
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 버튼에 brand 종류와 과잠 모양 적용 (#51)`

---

### Task 4: 과잠 머리와 공통 머리 교체

**Files:** Create `src/shared/ui/JacketHeader.tsx`, `jacket.css`, `src/app/routeHandle.ts` · Modify `src/shared/ui/index.ts`, `src/index.css`, `src/app/RootLayout.tsx`, `router.tsx`, `src/pages/PlaceholderPage.tsx`, `ui.css`(`.ub-header*` 삭제) · Test `src/shared/ui/jacketHeader.test.tsx` (새), `src/app/router.test.tsx`

**Interfaces:**
- Consumes: `schoolThemeVars`, `readableTextOn`, `isHexColor` (`@/shared/theme/schoolColor`), `paths.home`
- Produces:
  - `JacketHeader(props: { title?: string; schoolColor?: string; back?: { to: string; label: string }; steps?: { labels: readonly string[]; current: number }; children?: ReactNode })` — `current`는 0부터
  - `interface RouteHandle { ownHeader?: boolean }`

- [ ] **Step 1: 실패하는 테스트** (`MemoryRouter`로 감싼다. 로고는 `@/assets/brand/ubnori-wordmark.svg`를 `navyLogo`, `…-white.svg`를 `whiteLogo`로 import해 비교한다.)

```tsx
// alt=""인 장식 그림은 역할로 찾기 어려워 링크 안에서 직접 찾는다.
const logo = () => screen.getByRole('link', { name: '윱놀이 홈' }).querySelector('img');

it('제목을 h1로 보여 주고, 첫 화면으로 가는 로고를 둔다', () => {
  show(<JacketHeader title="로비" />);
  expect(screen.getByRole('heading', { level: 1, name: '로비' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '윱놀이 홈' })).toHaveAttribute('href', '/');
  expect(logo()).toHaveAttribute('src', whiteLogo);
});

it('제목을 안 주면 제목 요소를 만들지 않는다', () => {
  show(<JacketHeader />);
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
});

it('어두운 학교 색이면 그 색을 입히고 흰 로고를 쓴다', () => {
  show(<JacketHeader title="t" schoolColor="#C1272D" />);
  const header = screen.getByRole('banner');
  expect(header).toHaveClass('ub-jacket--school');
  expect(header.style.getPropertyValue('--school-primary')).toBe('#C1272D');
  expect(logo()).toHaveAttribute('src', whiteLogo);
});

it('밝은 학교 색이면 글자색은 남색이고 남색 로고를 쓴다', () => {
  show(<JacketHeader title="t" schoolColor="#ffd700" />);
  expect(screen.getByRole('banner').style.getPropertyValue('--school-on-primary')).toBe('#14213d');
  expect(logo()).toHaveAttribute('src', navyLogo);
});

it.each(['', 'red', '#fff'])('학교 색이 "%s"이면 남색 머리다', (color) => {
  show(<JacketHeader title="t" schoolColor={color} />);
  expect(screen.getByRole('banner')).not.toHaveClass('ub-jacket--school');
  expect(logo()).toHaveAttribute('src', whiteLogo);
});

it('단계를 주면 지금 단계를 알린다', () => {
  show(<JacketHeader title="t" steps={{ labels: ['약관', '학교', '증명서', '심사'], current: 1 }} />);
  const list = screen.getByRole('list', { name: '4단계 중 2단계' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(4);
  expect(within(list).getByText('학교')).toHaveAttribute('aria-current', 'step');
});

it('뒤로 가기를 주면 링크를 보여 준다', () => {
  show(<JacketHeader title="t" back={{ to: '/lobby', label: '로비' }} />);
  expect(screen.getByRole('link', { name: '로비' })).toHaveAttribute('href', '/lobby');
});
```

`router.test.tsx`에 추가한다: `/lobby`(ACTIVE 회원)와 `/login`(비회원)에서 각각 "윱놀이 홈" 링크가 **정확히 하나**이고, `/lobby`의 `banner` 안에 h1 "로비"가 있다.

- [ ] **Step 2:** `npx vitest run src/shared/ui src/app` → FAIL
- [ ] **Step 3:** `JacketHeader`를 만든다. `<header>` 안에 내용 폭을 맞추는 상자(`--container-wide`)와 밑단 줄무늬(`aria-hidden`)를 둔다. 로고는 `alt=""`. 올바른 학교 색일 때만 `ub-jacket--school` 클래스와 `schoolThemeVars` 스타일을 준다. 글자색이 흰색이면 흰 로고, 아니면 남색 로고. 뒤로 가기 링크의 화살표는 `aria-hidden`.
- [ ] **Step 4:** `jacket.css`: 남색 머리는 바탕 `--color-navy`, 글자 흰색, 줄무늬 금색·흰색·주홍. 학교 머리는 바탕 `--school-primary`, 글자 `--school-on-primary`, 줄무늬 흰색·남색. **머리 안의 `:focus-visible`은 `outline-color: currentcolor`.** 제목은 `--font-display`.
- [ ] **Step 5:** `RootLayout`은 `useMatches()` 중 `handle.ownHeader`가 하나라도 true면 공통 머리를 그리지 않고, 아니면 `<JacketHeader />`를 그린다. `lobby`·`game/:gameId`·`ranking`·`me` 라우트에 `handle: { ownHeader: true }`를 준다. `PlaceholderPage`는 `<JacketHeader title={title} />`와 `main.ub-page`("준비 중인 화면입니다.", `children`)를 그린다.
- [ ] **Step 6:** `npm run check` 통과(기존 라우트 테스트 포함) → 커밋 `feat: 과잠 머리 부품과 공통 머리 교체 (#51)`

---

### Task 5: 와펜

**Files:** Create `src/shared/ui/SchoolPatch.tsx`, `patch.css` · Modify `src/shared/ui/index.ts`, `src/index.css`, `src/features/university/SchoolBadge.tsx`, `university.css` · Test `src/shared/ui/schoolPatch.test.tsx` (새)

**Interfaces:**
- Produces: `SchoolPatch(props: { letter: string; color: string; variant?: 'home' | 'pending'; label?: string; className?: string })` — `variant` 기본 `home`. `letter`는 문자열을 받아 첫 글자만 쓴다.

- [ ] **Step 1: 실패하는 테스트**

```tsx
const patch = (el: HTMLElement) => el.firstElementChild as HTMLElement;

it('첫 글자만 보여 주고, 이름이 없으면 스크린리더에서 감춘다', () => {
  const { container } = render(<SchoolPatch letter="새빛" color="#1D4ED8" />);
  expect(patch(container)).toHaveTextContent(/^새$/);
  expect(patch(container)).toHaveAttribute('aria-hidden', 'true');
});

it('이름을 주면 그림으로 알린다', () => {
  render(<SchoolPatch letter="한" color="#C1272D" label="한울 와펜" />);
  expect(screen.getByRole('img', { name: '한울 와펜' })).toBeInTheDocument();
});

it('home은 학교 색 바탕에 읽히는 글자색을 쓴다', () => {
  const { container } = render(<SchoolPatch letter="밝" color="#ffd700" />);
  expect(patch(container).style.color).toBe('rgb(20, 33, 61)');
});

it('pending은 점선이고, 밝은 학교 색이면 글자를 남색으로 쓴다', () => {
  const { container } = render(<SchoolPatch letter="밝" color="#ffd700" variant="pending" />);
  expect(patch(container)).toHaveClass('ub-patch--pending');
  expect(patch(container).style.color).toBe('rgb(20, 33, 61)');
});

it('pending은 충분히 진한 학교 색이면 그 색 글자를 쓴다', () => {
  const { container } = render(<SchoolPatch letter="한" color="#C1272D" variant="pending" />);
  expect(patch(container).style.color).toBe('rgb(193, 39, 45)');
});

it.each(['', 'red', '#fff'])('색이 "%s"이면 남색 와펜이다', (color) => {
  const { container } = render(<SchoolPatch letter="가" color={color} />);
  expect(patch(container).style.background).toContain('rgb(20, 33, 61)');
});

it.each([
  ['', '?'],
  ['🐯호랑이', '🐯'],
])('글자 "%s"는 "%s"로 보인다', (letter, shown) => {
  const { container } = render(<SchoolPatch letter={letter} color="#14213d" />);
  expect(patch(container).textContent).toBe(shown);
});
```

- [ ] **Step 2:** `npx vitest run src/shared/ui/schoolPatch.test.tsx` → FAIL (모듈 없음)
- [ ] **Step 3:** 만든다. 첫 글자는 `[...letter][0] ?? '?'`. pending 글자색은 학교 색과 흰색의 `contrastRatio`가 3 이상이면 학교 색, 아니면 남색. CSS: 원형, 크기는 CSS 변수 `--patch-size`(기본 4rem), 안쪽 박음질 선은 `::after`의 `dashed` 원(`currentColor`), 글자는 `--font-display`, pending은 흰 바탕에 점선 테두리(학교 색).
- [ ] **Step 4:** `SchoolBadge`의 대체 표시를 `<SchoolPatch letter={school.shortName} color={school.primaryColor} className="ub-school-badge" />`로 바꾼다. 이미지 우선, 실패 시 대체하는 동작은 그대로. `.ub-school-badge--fallback`을 지운다.
- [ ] **Step 5:** `npm run check` 통과(기존 "학교 배지" 테스트 3개 포함) → 커밋 `feat: 학교 와펜 부품 추가 (#51)`

---

### Task 6: 남은 부품 모양, 문서, 실제 화면 확인

**Files:** Modify `src/shared/ui/ui.css`, `docs/brand.md`, `README.md`

- [ ] **Step 1:** `ui.css`에서 입력·체크박스·창·알림·로딩의 모양만 시안에 맞춘다(둥글기 `--radius-md`/`--radius-lg`, 흰 카드, 남색 강조). TSX는 바꾸지 않는다. 창 제목은 `--font-display`. 알림(info)은 흰 바탕이라 테두리 `--color-border`를 둔다.
- [ ] **Step 2:** `docs/brand.md`의 색상 표(주홍은 가입 전 화면의 주요 버튼, 남색은 기본 버튼·머리, 바탕·입력 테두리 추가)와 README "디자인 시스템"(글꼴, 버튼 종류, 과잠 머리, 와펜, 라우트 `ownHeader`, 학교 색 기본값)을 고친다.
- [ ] **Step 3:** `npm run check` 통과. 테스트 개수가 시작 때보다 늘었는지 확인한다.
- [ ] **Step 4: 실제 화면.** 백엔드를 띄우고(`docker compose up -d --wait`, `./gradlew bootRun`) 개발 서버로 `/`, `/signup`, `/login`, `/terms`, `/없는주소`를 연다. 가입한 확인용 계정으로 `/onboarding` 학교 선택까지, DB에서 `ACTIVE`로 바꿔 `/lobby`를 연다. 폭 360·390·1280px. 각 화면에서 시안과 비교하고 콘솔 오류가 없는지 본다.
- [ ] **Step 5 (Review Focus 5):** 360px에서 닉네임·이메일에 띄어쓰기 없는 긴 값을 넣은 뒤 각 화면에서 `document.documentElement.scrollWidth <= document.documentElement.clientWidth`가 `true`인지 확인한다. 아니면 넘치는 요소를 고친다.
- [ ] **Step 6:** Tab 키로 머리의 로고 링크에 초점을 두고 테두리가 보이는지 화면으로 확인한다.
- [ ] **Step 7:** 확인용 계정·Redis 키를 지우고 서버를 끈다. 커밋 `feat: 입력·창·알림 모양과 디자인 문서 갱신 (#51)`

---

## 마무리

- [ ] 브랜치 전체를 검토한다(superpowers:requesting-code-review).
- [ ] 푸시하고 PR을 만든다: 제목 `feat: 과잠·와펜 공통 부품 (#51)`, 본문 한국어에 `Closes #51`, 글꼴 측정값, "설계 선택 (검토 부탁)", 확인한 것·못 한 것. 담당자 `dongyuppen`.
- [ ] Auto-fix를 켠다. CI가 통과하면 상시 지시에 따라 머지한다(조건: 모든 체크 성공, 충돌·리뷰 댓글 없음).
