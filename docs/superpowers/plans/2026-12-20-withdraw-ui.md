# 회원 탈퇴 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 회원이 마이페이지와 학적 인증 화면에서 비밀번호를 확인하고 탈퇴할 수 있고, 관리자 화면이 탈퇴한 회원을 바르게 보인다.

**Architecture:** 탈퇴 버튼과 확인 창을 한 컴포넌트(`features/auth/WithdrawButton.tsx`)로 만들어 두 화면에 놓는다. 서버 호출은 `authApi.withdraw`가 하고, 성공 뒤의 화면 이동 → 알림 → 로그인 상태 지우기는 창이 순서대로 한다. 관리자 화면은 `AccountStatus`에 `WITHDRAWN`을 더하고 신고 조치 버튼을 가린다.

**Tech Stack:** React 19, react-router 8, TanStack Query, Vitest + Testing Library

**Spec:** `docs/superpowers/specs/2026-12-20-withdraw-ui-design.md`

## Global Constraints

- 문구는 설계 문서의 글자 그대로: 버튼 `회원 탈퇴`, 창 제목 `정말 탈퇴할까요?`, 첫 줄 `탈퇴하면 되돌릴 수 없어요.`, 항목 `이메일·비밀번호·닉네임과 올린 증명서 파일을 지워요.` / `지난 판은 상대에게 '탈퇴한 회원'으로 남고, 학교 점수와 동의·심사 기록은 남아요.`, 라벨 `비밀번호`, 버튼 `취소`·`탈퇴하기`, 빈 값 `비밀번호를 입력해 주세요.`, 알림 `탈퇴가 끝났어요.`, 관리자 `탈퇴`·`탈퇴한 회원이라 기각만 할 수 있어요.`
- 비밀번호 입력은 64자까지, `type="password"`, `autoComplete="current-password"`.
- 공용 버튼 모양을 화면 CSS로 바꿀 때는 `.ub-btn.화면클래스`로 적는다(공용 CSS가 뒤에 실려 덮는다).
- 새 의존성 없음. 서버 변경 없음.
- 커밋 메시지는 한국어, 끝에 `(#24)`. `Co-Authored-By` 같은 attribution 줄을 넣지 않는다.

## Review Focus

1. 탈퇴 성공 직후 로그인 화면으로 튕기거나 `로그인이 만료되었습니다`가 함께 뜬다. 기대: 첫 화면과 `탈퇴가 끝났어요.`만.
2. 심사 중 화면은 인증 현황을 주기적으로 다시 묻는다. 탈퇴 뒤에도 계속 물어 401을 받는다. 기대: 탈퇴 뒤에는 그 요청이 더 나가지 않는다.
3. 버튼이나 Enter를 연달아 눌러 두 번 보낸다. 기대: 한 번만.
4. 좁은 휴대폰(폭 375 이하)에서 창의 버튼이 화면 밖에 있다. 기대: 창 안에서 스크롤해 누를 수 있다.
5. 접근 토큰이 만료된 채 `탈퇴하기`를 누른다. 기대: 재발급 뒤 다시 보내 성공한다(`auth: false`를 주지 않는다).

---

### Task 1: 탈퇴 창과 마이페이지

**Files:**
- Create: `src/features/auth/WithdrawButton.tsx`, `src/features/auth/withdraw.css`, `src/features/auth/withdraw.test.tsx`
- Modify: `src/features/auth/authApi.ts`, `src/shared/api/types.ts` (`ApiErrorCode`에 `'WITHDRAW_PASSWORD_MISMATCH'`), `src/pages/MyPage.tsx` (로그아웃 아래)

**Interfaces:**
- Produces:
  ```ts
  // authApi.ts — 로그인 상태는 건드리지 않는다(부른 쪽이 화면을 옮긴 뒤 지운다)
  export async function withdraw(password: string): Promise<void>  // api.post('/api/auth/withdraw', { password })
  // WithdrawButton.tsx — 버튼과, 눌렀을 때만 만들어지는 확인 창
  export function WithdrawButton(): JSX.Element
  ```

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `withdraw.test.tsx`는 로그인 상태가 실제로 바뀌어야 라우트 가드까지 시험되므로, `renderRoutes`(고정 상태) 대신 파일 안의 도우미로 그린다: `api.session.set(member('ACTIVE'))`, `vi.spyOn(api, 'restoreSession').mockResolvedValue(null)`, `QueryClientProvider > AuthProvider > RouterProvider(createMemoryRouter(routes, { initialEntries: [path] }))`. `api.get`은 `pages/myPage.test.tsx`의 `serve`처럼 흉내 낸다. 테스트 비밀번호는 `pass1234`.
  - `회원 탈퇴를 누르면 안내와 비밀번호 칸이 있는 창이 열리고 아무것도 보내지 않는다`: 대화상자 이름 `정말 탈퇴할까요?`, 안내 세 줄, 라벨 `비밀번호`에 초점, `post` 호출 없음.
  - `비밀번호가 비면 보내지 않고 알린다`: `비밀번호를 입력해 주세요.`, `post` 호출 없음.
  - `성공하면 첫 화면으로 가서 알리고 로그인 상태를 지운다`: `post`가 정확히 `('/api/auth/withdraw', { password: 'pass1234' })`로 한 번(옵션 인자 없음), `router.state.location.pathname === '/'`, `탈퇴가 끝났어요.`가 보임, `api.session.getAuth()` null, `로그인이 만료되었습니다` 없음.
  - `비밀번호가 틀리면 칸 아래에 알리고 초점을 두며 로그인은 유지한다`: `ApiError(400, 'WITHDRAW_PASSWORD_MISMATCH', '비밀번호가 올바르지 않습니다.')` → 칸의 설명이 그 문구, 칸에 초점, 주소 `/me`, `getAuth()` 있음.
  - `진행 중인 판이 있으면 창에 이유를 보이고, 닫았다 열면 비어 있다`: `ApiError(409, 'WITHDRAW_GAME_IN_PROGRESS', '진행 중인 판이 끝난 뒤에 탈퇴할 수 있습니다.')` → `role="alert"`에 그 문구. `취소` 뒤 다시 열면 입력값 `''`, alert 없음.
  - `보내는 동안에는 닫히지 않고 두 번 보내지 않는다`: 끝나지 않는 `post` → Enter 두 번·`탈퇴하기` 클릭에도 `post` 1번, `취소`는 disabled, Esc 뒤에도 창이 있음.
- [ ] **Step 2: 실패를 확인한다.** `npx vitest run src/features/auth/withdraw.test.tsx` → 버튼 `회원 탈퇴`를 찾지 못해 6개 FAIL.
- [ ] **Step 3: 구현한다.**
  - 창은 `ReportDialog`를 따른다: `Modal`, `useMutation`, 보내는 동안 `close` 무시, 결과는 훅의 `onSuccess`/`onError`에서 받는다. 입력은 `<form id=…>` 안의 `TextField`, `탈퇴하기`는 `Button variant="danger" type="submit" form={id}`(Enter로도 보낸다). `isPending`이면 submit을 무시한다.
  - `onSuccess`: `await navigate(paths.home, { replace: true, flushSync: true })` → `toast.show('탈퇴가 끝났어요.', 'success')` → `api.session.clear()`. 순서가 바뀌면 라우트 가드가 로그인 화면으로 보낸다(주석으로 남긴다).
  - `onError`: `WITHDRAW_PASSWORD_MISMATCH` 또는 `fieldErrors().password` → 칸 오류 + 초점, 나머지는 `errorMessage(error)`를 `role="alert" className="ub-form-error"`로.
  - 여는 버튼은 `Button variant="secondary" className="ub-withdraw"`, CSS는 `.ub-btn.ub-withdraw`로 테두리·배경 없이 작은 밑줄 글자, 가운데 정렬(`.ub-btn.ub-me__report` 참고).
- [ ] **Step 4: 통과를 확인한다.** `npx vitest run src/features/auth/withdraw.test.tsx src/pages/myPage.test.tsx` → PASS.
- [ ] **Step 5: 커밋.** `git add -A && git commit -m "feat: 마이페이지에서 회원 탈퇴 (#24)"`

### Task 2: 학적 인증 화면

**Files:**
- Modify: `src/pages/OnboardingPage.tsx`
- Test: `src/features/auth/withdraw.test.tsx` (추가)

**Interfaces:**
- Consumes: `WithdrawButton` (Task 1)

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 같은 도우미로 `/onboarding`.
  - `학적 인증 화면의 모든 상태에 회원 탈퇴가 있다` (`it.each`): 인증 전·약관 미동의, 인증 전·약관 동의, `UNDER_REVIEW`, `REJECTED`, 약관 불러오기 실패 — 각 화면의 제목이나 문구를 기다린 뒤 버튼 `회원 탈퇴`가 하나.
  - `심사 중 화면에서 탈퇴하면 첫 화면으로 가고 현황을 더 묻지 않는다`: 성공 뒤 주소 `/`, `/api/verifications/me` 호출 수가 가짜 타이머로 폴링 간격의 두 배를 지나도 그대로.
- [ ] **Step 2: 실패를 확인한다.** `npx vitest run src/features/auth/withdraw.test.tsx` → 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.** `OnboardingPage`가 지금 고르는 화면 아래에 `<div className="ub-page ub-page--narrow onb-withdraw"><WithdrawButton /></div>`를 한 번만 둔다(화면이 바뀌어도 창의 상태가 남는 자리). 여백은 `withdraw.css`에서 맞춘다.
- [ ] **Step 4: 통과를 확인한다.** `npx vitest run src/features/auth src/features/onboarding src/app` → PASS.
- [ ] **Step 5: 커밋.** `git commit -am "feat: 학적 인증 화면에서도 회원 탈퇴 (#24)"`

### Task 3: 관리자 화면의 탈퇴한 회원

**Files:**
- Modify: `src/shared/api/types.ts` (`AccountStatus`에 `'WITHDRAWN'`, `ApiErrorCode`에 `'TARGET_WITHDRAWN'`), `src/features/admin/accountStatusLabel.ts`, `src/features/auth/access.ts` (`homePathFor`: `WITHDRAWN`은 `SUSPENDED`와 같이 `paths.home`), `src/features/admin/reports/ReportActions.tsx`
- Test: `src/features/admin/reports/reports.test.tsx`, `src/features/auth/access.test.ts`

**Interfaces:**
- Consumes: 없음

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `탈퇴한 대상은 탈퇴로 보이고 기각만 할 수 있다`: 대상 `accountStatus: 'WITHDRAWN'`, 상태 `OPEN` → `계정 상태` 값 `탈퇴`, 버튼 `기각`만(`정지`·`닉네임 변경`·`정지 해제` 없음), `탈퇴한 회원이라 기각만 할 수 있어요.`
  - `조치하는 사이 대상이 탈퇴하면 창을 닫고 서버 문구를 알린 뒤 다시 불러온다`: `post`가 `ApiError(409, 'TARGET_WITHDRAWN', '탈퇴한 회원은 제재할 수 없습니다. 신고는 기각으로 닫아 주세요.')`, 두 번째 상세 응답은 `WITHDRAWN` → 대화상자 없음, 알림에 그 문구, `정지` 버튼 사라짐.
  - `access.test.ts`: `homePathFor('WITHDRAWN')`이 `/`.
- [ ] **Step 2: 실패를 확인한다.** `npx vitest run src/features/admin/reports src/features/auth/access.test.ts` → 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.** `ReportActions`: `open && !withdrawn`일 때만 `정지`·`닉네임 변경`, `기각`은 `open`이면 늘, `open && withdrawn`이면 안내 문장. `CONFLICTS`에 `'TARGET_WITHDRAWN'`.
- [ ] **Step 4: 통과를 확인한다.** `npx vitest run src/features/admin src/features/auth && npm run typecheck` → PASS.
- [ ] **Step 5: 커밋.** `git commit -am "feat: 관리자 화면에서 탈퇴한 회원 표시 (#24)"`

### Task 4: 실제 화면 확인과 전체 검사

**Files:**
- Modify: 확인에서 나온 CSS·문구만

- [ ] **Step 1: 로컬 백엔드(main)와 프런트를 띄워 실제로 탈퇴한다.** 개발용 계정을 새로 만들어 (1) 승인 상태로 마이페이지에서, (2) 인증 전 상태로 학적 인증 화면에서 탈퇴한다. 확인: 틀린 비밀번호 문구, 성공 뒤 첫 화면·알림, 새로고침해도 로그인 안 됨, 같은 계정 로그인 실패.
- [ ] **Step 2: 폭 375×600에서 창을 확인한다.** 버튼 두 개가 보이거나 창 안에서 스크롤해 닿는다. 스크린샷을 남긴다.
- [ ] **Step 3: 만든 계정·Redis 키를 지우고, 내가 띄운 프로그램만 끈다.**
- [ ] **Step 4: 전체 검사.** `npm run check` → 모두 통과.
- [ ] **Step 5: 고친 것이 있으면 커밋.** `git commit -am "fix: 탈퇴 화면 확인에서 나온 것 (#24)"`
