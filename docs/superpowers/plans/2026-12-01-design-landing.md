# 첫 화면·가입·로그인·약관·404 디자인 적용 계획 (#52)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 둘러보기·가입 화면(첫 화면, 회원가입, 로그인, 약관 3종, 404)을 승인된 과잠·와펜 시안과 같게 만든다.

**Architecture:** 각 화면이 `JacketHeader`로 자기 머리를 그리고 라우트에 `ownHeader`를 둔다. `JacketHeader`는 가운데 정렬·첫 화면용 모양과 "보이지 않는 제목"만 더한다. 첫 화면 그림은 장식용 SVG 컴포넌트이고, 색은 CSS 클래스와 토큰으로 칠한다. 공통 머리는 학적 인증·관리자 화면에 남는다(#53·#54).

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest, React Router 8, oxlint, prettier

**Spec:** `docs/superpowers/specs/2026-12-01-design-apply-design.md` (5절의 ②, 4절, 6절)

**기준 시안:** 디자인 캔버스의 `Main`, `LandingMore`, `Public`, `States`(404) 화면

## Global Constraints

- 색은 `tokens.css` 변수로만 쓴다. SVG의 칠도 CSS 클래스로 `var(--color-…)`를 쓴다.
- 문구는 시안의 **제목·버튼**을 적용한다. 약관 본문, 서버 오류 문구, 입력 검증 문구, 입력 도움말과 폼 아래 안내 문장은 바꾸지 않는다. 브라우저 탭 `<title>`은 그대로 둔다.
- 첫 화면 와펜에는 특정 학교를 넣지 않는다. "우리"와 "?"만 쓴다.
- **아직 없는 기능(소셜 로그인 버튼)은 넣지 않는다.**
- 로그인한 사람의 버튼("로비로 가기", "학적 인증 이어가기")과, 로그인 확인 중의 빈 상태는 지금 동작 그대로다.
- 참여 학교와 랭킹 빈 상태는 지금처럼 서버 데이터를 쓴다. 랜딩의 `#landing-rules`(심사 중 화면의 규칙 링크)는 유지한다.
- 가입 전 화면의 주요 버튼은 `brand`. 주홍 위 흰 글자는 19px 이상 굵은 글씨만.
- 모든 머리에 "윱놀이 홈" 링크가 **정확히 하나** 있고, 화면마다 h1이 하나다.
- 배포 빌드의 첫 화면에서 받는 글꼴은 600,000바이트 이하.
- 커밋 메시지는 한국어, 끝에 `(#52)`. attribution 줄을 넣지 않는다. 검사와 커밋은 `if npm run check; then git commit …; fi`처럼 묶는다.

## Review Focus

1. **로그인 상태 확인이 오래 걸릴 때** `/login`·`/signup`: 머리(로고 링크)가 사라지지 않고, 두 개가 되지도 않아야 한다. → Task 1
2. **심사 중·반려·인증 전 회원이 첫 화면**을 열 때: 가입 버튼이 어디에도 없고 "학적 인증 이어가기"만 보여야 한다. → Task 4
3. **360px의 첫 화면**: 큰 제목, 윷 그림, 서버가 주는 긴 학교 이름이 가로로 넘치지 않아야 한다. → Task 5
4. **학교 목록을 못 불러오거나 비었을 때**: 안내와 "다시 시도"가 새 모양에서도 읽히고 눌려야 한다. → Task 5
5. **360px의 약관 3종**: 긴 항목·주소·이메일이 넘치지 않아야 한다. → Task 5

## File Structure

| 파일 | 책임 |
| --- | --- |
| `src/shared/ui/JacketHeader.tsx`, `jacket.css` | 가운데 정렬·첫 화면 모양, 보이지 않는 제목 |
| `src/styles/base.css` | `ub-visually-hidden` 유틸 |
| `src/app/RouteGuard.tsx` | 자체 머리 화면의 로딩 중에도 머리를 그림 |
| `src/app/router.tsx` | `/`, `terms`, `privacy`, `document-collection`, `login`, `signup`, `*` 두 곳에 `ownHeader` |
| `src/pages/{SignupPage,LoginPage,LegalPage,NotFoundPage,LandingPage}.tsx` | 화면마다 자기 머리 |
| `src/pages/auth.css`, `notFound.css` (새) | 해당 화면 모양 |
| `src/features/consent/LegalDocumentView.tsx`, `legal.css` (새) | 본문만 그림(제목·시행일은 머리로) |
| `src/features/landing/HeroSection.tsx` | `HeroHeader`(머리)와 `HeroIntro`(소개·버튼)로 나눔 |
| `src/features/landing/HeroArt.tsx` (새) | 와펜 두 개와 윷가락 4개 장식 SVG |
| `src/features/landing/landing.css` | 첫 화면 전체 모양 |
| `src/shared/ui/ui.css` | 쓰지 않게 된 `.ub-legal*` 삭제 |
| `src/styles/tokens.css` | 윷가락 색 3개 |

## 준비

- [ ] `git checkout main && git pull && git checkout -b feat/design-landing`
- [ ] `npm ci && npm run check` 통과, 테스트 개수를 적는다(시작 기준 344개).
- [ ] 이 계획을 커밋한다: `docs: 첫 화면·가입·약관·404 디자인 적용 계획 (#52)`

---

### Task 1: 머리 부품 확장과 로딩 중 머리

**Files:** Modify `src/shared/ui/JacketHeader.tsx`, `jacket.css`, `src/styles/base.css`, `src/app/RouteGuard.tsx` · Test `src/shared/ui/jacketHeader.test.tsx`, `src/app/RouteGuard.test.tsx`

**Interfaces:** Produces: `JacketHeader` props에 `title?: ReactNode`(기존 string에서 넓힘), `hideTitle?: boolean`, `layout?: 'default' | 'centered' | 'hero'`(기본 `default`, 클래스 `ub-jacket--centered`/`ub-jacket--hero`). CSS 클래스 `ub-visually-hidden`.

- [ ] **Step 1: 실패하는 테스트**

```tsx
it('제목을 눈에만 숨길 수 있다(화면낭독기는 읽는다)', () => {
  show(<JacketHeader title="로그인" hideTitle />);

  expect(screen.getByRole('heading', { level: 1, name: '로그인' })).toHaveClass('ub-visually-hidden');
});

it.each(['centered', 'hero'] as const)('%s 모양을 고를 수 있다', (layout) => {
  show(<JacketHeader layout={layout} />);

  expect(screen.getByRole('banner')).toHaveClass(`ub-jacket--${layout}`);
});
```

`RouteGuard.test.tsx`에 추가: `renderRoutes('/lobby', { status: 'loading' })`에서 "윱놀이 홈" 링크가 정확히 하나이고, 로딩 상태 표시도 그대로 있다. (`/login`은 Task 2에서 `ownHeader`가 되므로 같은 확인을 Task 2의 테스트에 넣는다.)

- [ ] **Step 2:** `npx vitest run src/shared/ui src/app` → FAIL(`/lobby` 로딩 중 로고 링크 0개)
- [ ] **Step 3:** props를 추가한다. `ub-visually-hidden`은 `position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap`. `RouteGuard`의 로딩 분기는, `useMatches()` 중 `handle.ownHeader`가 있으면 `<JacketHeader />`를 로딩 표시 위에 그린다(공통 머리가 꺼진 화면만).
- [ ] **Step 4:** `jacket.css`: `centered`는 로고를 가운데에 크게(높이 6.25rem), 글을 가운데 정렬. `hero`는 로고 높이 4.5rem, 제목 크기 `2.625rem`(넓은 화면 3.25rem).
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 과잠 머리에 가운데·첫 화면 모양과 로딩 중 머리 추가 (#52)`

---

### Task 2: 회원가입과 로그인

**Files:** Modify `src/pages/SignupPage.tsx`, `LoginPage.tsx`, `src/app/router.tsx` · Create `src/pages/auth.css` · Test `src/app/router.test.tsx`

**Interfaces:** Consumes: Task 1의 `layout="centered"`, `hideTitle`.

- [ ] **Step 1: 실패하는 테스트** (`router.test.tsx`)
  - 표의 회원가입 제목 기대값을 `'입학 원서 쓰기'`로 바꾼다.
  - 추가:

```tsx
it('로그인 화면의 머리에는 숨긴 제목 "로그인"과 시안의 인사말이 있다', () => {
  renderRoutes(paths.login);
  const banner = within(screen.getByRole('banner'));

  expect(banner.getByRole('heading', { level: 1, name: '로그인' })).toHaveClass('ub-visually-hidden');
  expect(banner.getByText('오늘도 우리 학교 대표로')).toBeInTheDocument();
});

it.each([paths.login, paths.signup])('%s에는 아직 없는 소셜 로그인 버튼이 없다', (path) => {
  renderRoutes(path);

  expect(screen.queryByRole('button', { name: /카카오|Google|구글/ })).not.toBeInTheDocument();
});

it.each([paths.login, paths.signup])('%s는 로그인 확인 중에도 머리가 하나다', (path) => {
  renderRoutes(path, { status: 'loading' });

  expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
});
```

  - 기존 "로고 링크가 하나" 표에 `paths.signup`을 더한다.
- [ ] **Step 2:** `npx vitest run src/app src/features/auth` → FAIL(제목, 인사말). 소셜 버튼 테스트는 처음부터 통과한다(설계의 "넣지 않는다"를 지키는 안전망).
- [ ] **Step 3:** `login`·`signup` 라우트에 `handle: ownHeader`. 가입: `<JacketHeader title="입학 원서 쓰기" />` + `main.ub-page.ub-page--narrow` 안의 폼. 로그인: `<JacketHeader layout="centered" title="로그인" hideTitle><p className="auth-greeting">오늘도 우리 학교 대표로</p></JacketHeader>` + 폼. `<title>`은 그대로.
- [ ] **Step 4:** `npm run check` 통과(`forms.test`·`RouteGuard.test`의 h1 "로그인" 기대는 그대로 통과해야 한다) → 커밋 `feat: 회원가입·로그인에 과잠 머리 적용 (#52)`

---

### Task 3: 약관과 404

**Files:** Modify `src/pages/LegalPage.tsx`, `NotFoundPage.tsx`, `src/features/consent/LegalDocumentView.tsx`, `src/app/router.tsx`, `src/shared/ui/ui.css` · Create `src/features/consent/legal.css`, `src/pages/notFound.css` · Test `src/app/router.test.tsx`

- [ ] **Step 1: 실패하는 테스트**
  - 기존 404 테스트의 제목을 `'판 밖으로 나갔어요'`로 바꾸고, "처음으로 돌아가기" 링크가 `href="/"`와 클래스 `ub-btn`을 갖는 확인을 더한다.
  - 추가:

```tsx
it.each([paths.terms, paths.privacy, paths.documentCollection])(
  '%s는 제목과 시행일을 머리에 두고, h1은 하나다',
  (path) => {
    renderRoutes(path);
    const banner = within(screen.getByRole('banner'));

    expect(banner.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(banner.getByText(/^시행일 /)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  },
);

it.each([
  ['/no/such/page', {}],
  ['/admin/no-such-page', admin],
])('%s의 404에도 머리가 하나다', async (path, who) => {
  renderRoutes(path, who);

  expect(await screen.findByRole('heading', { level: 1, name: '판 밖으로 나갔어요' })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
});
```

- [ ] **Step 2:** `npx vitest run src/app src/features/consent` → FAIL
- [ ] **Step 3:** `terms`·`privacy`·`document-collection`·`*`(최상위와 admin 아래 두 곳)에 `handle: ownHeader`. `LegalPage`: `<JacketHeader title={document.title}><p>{`시행일 ${document.effectiveDate}`}</p></JacketHeader>` + 흰 카드 안의 `LegalDocumentView` + "처음으로". `LegalDocumentView`는 h1과 시행일을 지우고 구역만 그린다. `.ub-legal*` 규칙은 `legal.css`로 옮기고 `ui.css`에서 지운다. 약관 `h2`는 본문 글꼴 굵게 `--text-md`(긴 문서에서 제목 글꼴은 읽기 어렵다).
  `NotFoundPage`: `<JacketHeader />` + 가운데 정렬 `main`: 장식 윷가락 2개(SVG, `aria-hidden`, 칠은 CSS 클래스), `<h1>판 밖으로 나갔어요</h1>`, `페이지를 찾을 수 없어요. 주소가 바뀌었거나 없는 페이지예요.`, `<ButtonLink to={paths.home}>처음으로 돌아가기</ButtonLink>`. `<title>`은 그대로.
  윷가락 색 토큰: `--color-yut-light: #f7e7c1`, `--color-yut-dark: #c99a55`, `--color-yut-grain: #a87b3b`.
- [ ] **Step 4:** `npm run check` 통과(`consent.test`의 "시행일 {버전}" 확인 포함) → 커밋 `feat: 약관과 404에 새 디자인 적용 (#52)`

---

### Task 4: 첫 화면 상단

**Files:** Modify `src/features/landing/HeroSection.tsx`, `src/pages/LandingPage.tsx`, `src/features/landing/landing.css`, `src/app/router.tsx` · Create `src/features/landing/HeroArt.tsx` · Test `src/features/landing/landing.test.tsx`, `src/app/router.test.tsx`, `src/app/RouteGuard.test.tsx`

**Interfaces:**
- Consumes: Task 1의 `layout="hero"`, `title?: ReactNode`; Task 3의 윷가락 색 토큰.
- Produces: `HeroHeader()`, `HeroIntro()` (`HeroSection.tsx`), `HeroArt()` (`HeroArt.tsx`)

- [ ] **Step 1: 실패하는 테스트**
  - `router.test.tsx`·`RouteGuard.test.tsx`의 첫 화면 h1 기대값을 `'우리 학교 이름 걸고, 윷 한 판'`으로 바꾼다. "로고 링크가 하나" 표에 `paths.home`을 더한다.
  - `landing.test.tsx`: 첫 테스트의 h1을 바꾼다. "비회원에게는…" 테스트는 아래로 바꾼다. "인증을 마친 회원" 테스트에는 `'가입하고 우리 학교로 뛰기'` 링크가 없다는 확인을 더한다.

```tsx
it('비회원에게는 가입과 로그인으로 가는 링크를 보여 준다', () => {
  renderRoutes('/');

  const heroJoin = screen.getByRole('link', { name: '가입하고 우리 학교로 뛰기' });
  const closingJoin = screen.getByRole('link', { name: '가입하고 시작하기' });
  for (const link of [heroJoin, closingJoin]) {
    expect(link).toHaveAttribute('href', '/signup');
    expect(link).toHaveClass('ub-btn--brand');
  }
  expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login');
});

it('첫 화면 머리에 제목이 있고, 상단에는 특정 학교를 넣지 않는다', () => {
  renderRoutes('/');
  const banner = screen.getByRole('banner');

  expect(within(banner).getByRole('heading', { level: 1, name: '우리 학교 이름 걸고, 윷 한 판' })).toBeInTheDocument();
  // 제목에도 "우리"가 있으므로 와펜 그림의 글자만 따로 확인한다.
  expect([...banner.querySelectorAll('svg text')].map((t) => t.textContent)).toEqual(['우리', '?']);
  expect(banner).not.toHaveTextContent(/한울|새빛|푸른/);
});

it('진급 순서를 다섯 단계로 보여 준다', () => {
  renderRoutes('/');
  const track = screen.getByRole('list', { name: '진급 순서' });

  expect(within(track).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    '1학년', '2학년', '3학년', '4학년', '졸업',
  ]);
});

it.each(['PENDING_VERIFICATION', 'UNDER_REVIEW', 'REJECTED'] as const)(
  '%s 회원에게는 가입 버튼 없이 학적 인증을 이어가라고만 한다',
  (status) => {
    renderRoutes('/', { auth: member(status) });

    expect(screen.getByRole('link', { name: '학적 인증 이어가기' })).toHaveAttribute('href', '/onboarding');
    expect(screen.queryByRole('link', { name: /가입하고/ })).not.toBeInTheDocument();
  },
);
```
- [ ] **Step 2:** `npx vitest run src/features/landing src/app` → FAIL(새 제목·버튼·진급 순서)
- [ ] **Step 3:** `/` 라우트에 `handle: ownHeader`. `HeroHeader`: `<JacketHeader layout="hero" title={<>우리 학교 이름 걸고,{' '}<br />윷 한 판</>}><HeroArt /></JacketHeader>`. `HeroArt`: `aria-hidden` 장식 SVG(`viewBox="0 0 342 226"`). 왼쪽 와펜은 흰 테두리와 박음질 선, 글자 "우리", 오른쪽은 흰 바탕 점선 와펜에 "?", 아래에 윷가락 4개(시안 `Main`의 좌표). 칠은 CSS 클래스.
  와펜 글자는 SVG `<text>`로 넣는다(위 테스트가 이 두 글자를 확인한다).
  `HeroIntro`: 문장 `말이 하나 날 때마다 한 학년. 넷을 먼저 내면 졸업, 우리 학교의 승리예요.`("졸업" 강조), `<ol aria-label="진급 순서">`, 지금의 `Actions`(비회원 첫 버튼 문구만 `가입하고 우리 학교로 뛰기`), 아래 안내 `학적 인증을 마친 대학 구성원만 참여할 수 있어요.`
  `LandingPage`: `<HeroHeader />` 다음에 `main.ub-page.landing` 안에 `<HeroIntro />`와 지금의 구역들. 지금의 `sticksLockup` 그림은 쓰지 않는다.
- [ ] **Step 4:** 40rem 이상에서는 머리의 제목과 그림을 나란히 둔다. `npm run check` 통과 → 커밋 `feat: 첫 화면 상단을 과잠 시안으로 (#52)`

---

### Task 5: 소개 구역, 초점 표시, 문서, 실제 화면 확인

**Files:** Modify `src/features/landing/landing.css`, `README.md`

- [ ] **Step 1:** 시안 `LandingMore`대로 모양만 바꾼다(문구·구조·제목 단계는 그대로). 게임 소개는 흰 판 하나에 구분선, 놀이 방법은 남색 판에 금색 단계 이름(앞의 번호는 지운다), 참여 학교는 흰 판의 와펜, 랭킹 빈 상태는 점선, 마무리는 남색 판 위에 밑단 줄무늬. 넓은 화면에서는 지금처럼 여러 열.
- [ ] **Step 2:** `#51` 검토에서 미룬 문제: `.landing-closing :focus-visible { outline-color: currentcolor; }`
- [ ] **Step 3:** README의 디자인 시스템에서 "어느 화면이 자체 머리를 쓰는지"를 고친다(공통 머리가 남은 곳: 학적 인증, 관리자).
- [ ] **Step 4:** `npm run check` 통과.
- [ ] **Step 5: 실제 화면.** 배포 빌드(`VITE_API_BASE_URL=http://localhost:8080 npm run build`)를 5173 포트 미리보기로, 백엔드를 켜고 연다. `/`, `/signup`, `/login`, 약관 3종, 없는 주소를 **360·390·1280px**에서 열어:
  - 가로 넘침 없음(`documentElement.scrollWidth <= clientWidth`), "윱놀이 홈" 1개, h1 1개, 새로 연 화면의 실패한 요청 없음
  - 390px에서 시안과 눈으로 비교하고 다른 점을 고치거나 적는다
  - 가입 → 학적 인증 화면 도착, 로그인한 상태의 첫 화면 버튼 확인(확인용 계정은 끝나고 지운다)
- [ ] **Step 6 (Review Focus 3·4·5):** 360px에서 참여 학교 이름에 띄어쓰기 없는 긴 값을 넣어 넘침을 재고, 백엔드를 끈 상태에서 첫 화면의 학교 구역 안내와 "다시 시도"를 확인하고, 약관 3종의 넘침을 잰다.
- [ ] **Step 7:** Tab으로 머리 로고, 첫 화면 버튼, **마무리 구역 버튼**의 초점 테두리가 보이는지 원본 크기 화면으로 확인한다.
- [ ] **Step 8:** 배포 빌드 첫 화면의 woff2 합계(600,000바이트 이하, 측정법은 #51 계획 Task 1)와 CSS 전송 크기를 적는다. 확인용 데이터·서버를 정리하고 커밋 `feat: 첫 화면 소개 구역 디자인과 초점 표시 수정 (#52)`

---

## 마무리

- [ ] 브랜치 전체를 검토한다(superpowers:requesting-code-review).
- [ ] 푸시하고 PR을 만든다: 제목 `feat: 첫 화면·가입·로그인·약관·404 디자인 적용 (#52)`, 본문 한국어에 `Closes #52`, 시안과 다른 점, "설계 선택 (검토 부탁)", 측정값, 확인한 것·못 한 것. 담당자 `dongyuppen`.
- [ ] Auto-fix를 켠다. CI가 통과하면 상시 지시에 따라 머지한다.

## 시안과 일부러 다르게 하는 것

- 로그인 화면의 "로그인" 제목은 눈에만 숨긴다(화면낭독기와 탭 제목은 유지).
- 로그인 폼 아래 문장은 지금의 "아직 계정이 없나요?"를 유지한다(제목·버튼이 아니라 안내 문장).
- 소셜 로그인 버튼과 시안의 설계 메모는 넣지 않는다.
- 첫 화면 와펜은 "한·새" 대신 "우리"와 "?"이다.
