# 오류·점검 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 화면이 깨지거나 앱을 열 때 서버에 못 닿으면, 무슨 일인지 알려 주고 다시 시도할 수 있는 화면을 보인다.

**Architecture:** 404 화면의 틀을 `ErrorScreen`으로 뽑아 서버 오류·화면 오류 화면이 함께 쓴다. `RouteGuard`는 복원 오류가 서버 문제면 로그인으로 보내지 않고 그 화면을 그리고, 화면 오류는 라우트의 `errorElement`가 받는다. 서버는 그대로 둔다.

**Tech Stack:** React 19, React Router, TypeScript, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-29-error-screens-design.md`

## Global Constraints

- 서버 문제는 `ApiError`의 `status`가 0(연결 실패·시간 초과)이거나 500 이상일 때뿐이다. 503은 점검이다.
- 로그인이 필요한 화면(`signedIn`·`active`·`admin`)에서만 서버 화면을 그린다. `guest` 화면과 누구나 보는 화면은 그대로다.
- 복원에 실패한 뒤 로그인에 성공하면 그 오류는 잊는다.
- 문구(그대로): `서버에 연결할 수 없어요` / `지금 점검 중이에요` / `문제가 생겼어요`, 버튼 `다시 시도`(서버), `다시 불러오기`·`처음으로`(화면 오류).
- 오류 내용(메시지·스택)은 화면에 보이지 않는다.
- 새 라이브러리를 넣지 않는다.

## Review Focus

1. 서버가 꺼진 채 열었다가, 로그인 화면에서 로그인하고 다시 로그아웃 → 보호 화면은 로그인으로 간다(작업 1·2).
2. 만료·정지·그 밖의 4xx → 지금처럼 로그인 화면으로 간다(작업 2).
3. 로그인한 상태에서는 복원 오류가 남아 있어도 화면이 열린다(작업 2).
4. 화면 오류에서 `처음으로`를 누르면 앱을 새로 열어, 깨진 상태가 남지 않는다(작업 3).
5. 320px에서 버튼 두 개와 문구가 넘치지 않는다(마무리 확인).

---

### Task 1: 로그인에 성공하면 복원 오류를 잊기

**Files:**

- Modify: `src/features/auth/AuthProvider.tsx`
- Test: `src/features/auth/AuthProvider.test.tsx`

**Interfaces:**

- Produces: `useAuth().restoreError`는 `auth`가 한 번이라도 생기면 `null`이다(로그아웃 뒤에도).

- [ ] **Step 1: 실패하는 테스트 쓰기**

```tsx
it('복원에 실패한 뒤 로그인에 성공하면 그 오류를 잊는다', async () => {
  vi.spyOn(api, 'restoreSession').mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', '오류'));
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await screen.findByText('ready|비회원|오류');

  act(() => api.session.set(member));
  expect(screen.getByText('ready|윷꾼|정상')).toBeInTheDocument();

  act(() => api.session.clear());
  expect(screen.getByText('ready|비회원|정상')).toBeInTheDocument();
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/auth/AuthProvider.test.tsx`
Expected: FAIL (`ready|윷꾼|오류`)

- [ ] **Step 3: 구현**

- [ ] **Step 4: 통과 확인** — 같은 명령. Expected: PASS

- [ ] **Step 5: 커밋** — `fix: 로그인에 성공하면 복원 오류를 잊는다 (#27)`

### Task 2: 서버에 못 닿을 때

**Files:**

- Create: `src/pages/ErrorScreen.tsx`, `src/pages/ServerUnavailablePage.tsx`
- Modify: `src/pages/NotFoundPage.tsx`, `src/pages/notFound.css`, `src/features/auth/access.ts`, `src/app/RouteGuard.tsx`, `src/test/renderRoutes.tsx`
- Test: `src/features/auth/access.test.ts`(있으면 덧붙이고 없으면 만든다), `src/app/RouteGuard.test.tsx`

**Interfaces:**

- Consumes: Task 1의 `restoreError`
- Produces:

```ts
// access.ts
export function serverProblem(error: unknown): 'maintenance' | 'unreachable' | null;

// ErrorScreen.tsx — 404 화면의 틀(윷가락 그림·h1·설명·버튼 자리). <title>은 `${pageTitle} · 윱놀이`.
export function ErrorScreen(props: {
  pageTitle: string;
  heading: string;
  message: string;
  withHeader?: boolean; // 기본 true: JacketHeader
  children: ReactNode; // 버튼들
}): ReactElement;

// ServerUnavailablePage.tsx
export function ServerUnavailablePage(props: {
  maintenance: boolean;
  withHeader?: boolean;
}): ReactElement;
```

`renderRoutes`의 `who`에 `restoreError?: unknown`을 더한다.

- [ ] **Step 1: 실패하는 테스트 쓰기**

```ts
// access.test.ts
it.each([
  [new ApiError(0, 'NETWORK_ERROR', ''), 'unreachable'],
  [new ApiError(0, 'TIMEOUT', ''), 'unreachable'],
  [new ApiError(500, 'INTERNAL_ERROR', ''), 'unreachable'],
  [new ApiError(502, 'UNKNOWN_ERROR', ''), 'unreachable'],
  [new ApiError(503, 'UNKNOWN_ERROR', ''), 'maintenance'],
  [new ApiError(403, 'FORBIDDEN', ''), null],
  [new ApiError(429, 'UNKNOWN_ERROR', ''), null],
  [new Error('bug'), null],
  [null, null],
])('%s → %s', (error, expected) => {
  expect(serverProblem(error)).toBe(expected);
});
```

```tsx
// RouteGuard.test.tsx
const offline = new ApiError(0, 'NETWORK_ERROR', '');
const heading = (name: string) => screen.getByRole('heading', { level: 1, name });

it.each(['/lobby', '/ranking', '/me', '/onboarding', '/admin/verifications'])(
  '서버에 못 닿으면 %s에서 로그인으로 보내지 않고 알린다',
  (path) => {
    const router = renderRoutes(path, { restoreError: offline });

    expect(heading('서버에 연결할 수 없어요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  },
);

it('503이면 점검 중이라고 알린다', () => {
  renderRoutes('/lobby', { restoreError: new ApiError(503, 'UNKNOWN_ERROR', '') });

  expect(heading('지금 점검 중이에요')).toBeInTheDocument();
});

it('다시 시도는 지금 주소를 다시 연다', () => {
  // window.location.reload를 막고 한 번 불리는지 본다.
});

it('서버 문제가 아니면 지금처럼 로그인으로 간다', () => {
  const router = renderRoutes('/lobby', { restoreError: new ApiError(403, 'FORBIDDEN', '') });

  expect(router.state.location.pathname).toBe('/login');
});

it('로그인 화면은 서버에 못 닿아도 그대로다', () => {
  renderRoutes('/login', { restoreError: offline });

  expect(heading('로그인')).toBeInTheDocument();
});

it('로그인한 상태면 복원 오류가 남아 있어도 화면이 열린다', () => {
  renderRoutes('/lobby', { auth: member('ACTIVE'), restoreError: offline });

  expect(heading('로비')).toBeInTheDocument();
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/app/RouteGuard.test.tsx src/features/auth`
Expected: FAIL

- [ ] **Step 3: 구현.** `RouteGuard`는 복원 중 검사 다음에 `access !== 'guest' && !auth`이고 `serverProblem(restoreError)`가 있으면 `ServerUnavailablePage`를 그린다. 관리자면 `AdminHeader`를 그리고 `withHeader={false}`. `NotFoundPage`는 `ErrorScreen`을 쓰되 보이는 것은 그대로다. 둘째 줄 문구: 연결 실패 `인터넷 연결을 확인하고, 잠시 후 다시 시도해 주세요.`, 점검 `점검이 끝나면 다시 쓸 수 있어요. 잠시 후 다시 시도해 주세요.`

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/app src/features/auth src/pages`
Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 서버에 못 닿으면 로그인으로 보내지 않고 알린다 (#27)`

### Task 3: 화면이 깨졌을 때

**Files:**

- Create: `src/pages/CrashPage.tsx`
- Modify: `src/app/router.tsx`
- Test: `src/app/crash.test.tsx`

**Interfaces:**

- Consumes: `ErrorScreen`
- Produces: `CrashPage(props: { withHeader?: boolean }): ReactElement`

- [ ] **Step 1: 실패하는 테스트 쓰기.** `vi.mock`으로 `@/pages/LandingPage`와 `@/features/admin/verifications/VerificationListPage`가 `throw new Error('boom')`하게 하고, `@/features/admin/AdminMfaGate`는 `<Outlet />`만 그리게 한다. `console.error`는 조용히 시킨다.

```tsx
it('화면을 그리다 오류가 나면 안내와 두 가지 길을 보인다', () => {
  renderRoutes('/');

  expect(screen.getByRole('heading', { level: 1, name: '문제가 생겼어요' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeInTheDocument();
  // 앱을 새로 열어 깨진 상태를 버린다: 라우터 링크가 아니라 보통 링크다.
  expect(screen.getByRole('link', { name: '처음으로' })).toHaveAttribute('href', '/');
  expect(screen.queryByText(/boom/)).not.toBeInTheDocument();
});

it('관리자 화면의 오류는 관리자 머리를 한 번만 둔다', () => {
  renderRoutes('/admin/verifications', { auth: member('ACTIVE'), role: 'ADMIN' });

  expect(screen.getByRole('heading', { level: 1, name: '문제가 생겼어요' })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  expect(within(screen.getByRole('banner')).getByText('관리자')).toBeInTheDocument();
});

it('다시 불러오기는 지금 주소를 다시 연다', () => {
  // window.location.reload를 막고 한 번 불리는지 본다.
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/app/crash.test.tsx`
Expected: FAIL (React Router의 기본 오류 화면)

- [ ] **Step 3: 구현.** 뿌리 라우트에 `errorElement: <CrashPage />`, `admin` 라우트에 `errorElement: <CrashPage withHeader={false} />`. 둘째 줄 문구: `화면을 보여 주다가 오류가 났어요. 다시 불러와 주세요.`

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/app src/pages`
Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 화면이 깨지면 안내 화면 (#27)`

---

## 마무리 확인

- 프런트만 띄우고 백엔드를 끈 채 `/lobby`를 연다: "서버에 연결할 수 없어요"가 보이고 주소가 그대로다.
- 503은 로컬 8080에 임시 응답 서버(CORS 헤더 포함)를 띄워 "지금 점검 중이에요"를 본다.
- 화면 오류는 `LandingPage`에 임시로 `throw`를 넣어 본 뒤 되돌린다(`git diff`가 비어야 한다).
- 세 화면과 404를 320px에서 본다: 가로 스크롤이 없다.
- 띄운 서버를 끄고 `.claude/launch.json`을 되돌리고 임시 파일을 지운다.
- `npm run check`가 exit 0(커밋은 통과했을 때만).
