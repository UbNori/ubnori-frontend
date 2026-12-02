# 관리자 화면 디자인 적용과 공통 머리 제거 계획 (#54)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 관리자 화면(2단계 인증 등록·코드 입력, 인증 심사 목록·상세, 관리자 404)을 승인된 시안과 같게 만들고, 모든 화면이 자기 머리를 갖게 됐으므로 남은 공통 머리를 없앤다.

**Architecture:** 관리자 라우트 묶음에 `AdminLayout`을 두어 관리자 머리(`AdminHeader`)를 한 곳에서 그린다. 그러면 로그인 확인 중, 2단계 인증 확인 중·오류·등록·코드 입력, 목록, 상세, 404 어디서나 머리가 있다. 이어서 `RootLayout`의 공통 머리와 `ownHeader` 라우트 설정(`routeHandle.ts`)을 없앤다. 관리자 상세가 빌려 쓰던 학적 인증 클래스(`onb-*`)는 관리자 자체 클래스로 분리한다.

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest, React Router 8, TanStack Query, oxlint, prettier

**Spec:** `docs/superpowers/specs/2026-12-01-design-apply-design.md` (5절 ④, 4절, 6절)

**기준 시안:** 디자인 캔버스 `Admin` 보드 3화면(2단계 인증, 심사 목록, 심사 상세)

## 계획 단계에서 정한 것 (검토 부탁)

1. **관리자 머리**: 남색 바탕에 흰 "윱놀이" 로고(첫 화면으로 가는 링크)와 "관리자" 글자, 아래에 금색 5px 선. 줄무늬·와펜은 없다(업무 화면). **제목(h1)은 머리가 아니라 본문에 둔다**(시안이 그렇다: 머리는 "윱놀이 관리자", 제목은 "인증 심사" 등). 그래서 화면마다 h1은 하나이고 머리에는 없다.
2. **머리는 `AdminLayout`이 한 번만 그린다.** 2단계 인증 관문 화면들이 자기 머리가 없어 공통 머리에 기대던 문제(지난 PR의 "관리자 404는 공통 머리 유지")도 이걸로 끝난다. 관리자 404는 `NotFoundPage withHeader={false}` 그대로, 머리는 레이아웃 것이다.
3. **공통 머리 제거**: `RootLayout`의 머리, `ownHeader` 라우트 설정, `useOwnHeader`, `routeHandle.ts`를 삭제한다. 로그인 확인 중의 머리는 `RouteGuard`가 항상 그린다(관리자 주소면 관리자 머리, 아니면 기본 과잠 머리).
4. 목록의 상태 탭은 지금의 `nav` + `aria-current` 버튼을 유지하고 모양만 시안(네모난 버튼, 선택은 남색)으로 바꾼다. 인증 코드 칸은 시안의 가운데 큰 글자·`000000` 안내 글을 적용한다.
5. 반려 버튼은 지금의 `danger`(`#c4271a`)를 유지한다(시안은 더 어두운 빨강 `#8F1D13`, 어느 쪽이든 흰 글자 대비는 충분).
6. 2단계 인증 등록의 "QR을 읽을 수 없나요?"는 지금의 펼침(`details`) 동작을 유지한다(시안의 "키 직접 입력" 링크 대신).
7. 시안의 예시 값(`[닉네임]`, `[학교]` 등)은 앱에 넣지 않는다.
8. 심사 상세가 빌려 쓰던 `onb-summary`·`onb-notice`·`onb-memo`는 관리자 자체 클래스(`adm-summary`·`adm-result`·`adm-memo`)로 옮긴다. 지난 PR에서 학적 인증 모양을 바꿀 때 관리자 화면이 같이 바뀐 일이 있었다. 결합을 끊는 것이다.

## Global Constraints

- **동작은 그대로**다: 2단계 인증 등록·코드 입력·잠김 처리, 인증 만료 시 코드 입력으로 되돌림, 심사 목록의 상태 탭·쪽 이동·주소 유지, 상세의 증명서 열람(누를 때만 링크 요청, 5분 만료), 확대·회전, 승인·반려 대화상자와 충돌 처리, 중복 경고. 기존 테스트는 **머리 구조가 바뀐 곳만** 고친다.
- 색은 `tokens.css` 변수로만 쓴다. 새 토큰이 필요하면 `tokens.test.ts`에 대비 조건을 더한다.
- 문구는 시안의 제목·버튼을 적용한다(관리자 시안은 지금 문구와 거의 같다). 서버 오류·입력 검증·반려 사유 문구는 바꾸지 않는다. 브라우저 탭 `<title>`은 그대로.
- 관리자 화면은 화면마다 h1 하나, "윱놀이 홈" 링크 하나, 머리(banner) 하나다. 로딩·오류·인증 확인 중에도 머리가 있다.
- 서버가 주는 긴 값(닉네임·이메일·학교 이름·반려 메모)은 띄어쓰기가 없어도 칸 안에서 줄을 바꾼다.
- 새 의존성을 더하지 않는다. 배포 빌드 첫 화면 글꼴은 600,000바이트 이하(이 PR은 글꼴을 바꾸지 않는다).
- 커밋 메시지는 한국어, 끝에 `(#54)`, attribution 줄 없음. 검사와 커밋은 `if npm run check; then git commit …; fi`로 묶는다.

## Review Focus

1. **머리 없는 화면이 없다**: 공통 머리를 없앤 뒤, 로그인 확인 중(모든 보호 화면), 2단계 인증 확인 중·오류·등록·코드 입력, 관리자 404, 비관리자가 `/admin`에 들어와 로비로 쫓겨나는 경로에서 머리가 정확히 하나이고, 두 개가 되지도 않는다. → Task 1, 2
2. **보호 이동**: 비회원은 로그인으로, 일반 회원은 로비로, 인증 전 회원은 학적 인증으로 가고, 이동한 화면에 머리가 하나다. → Task 2
3. **360px에서 긴 값**(띄어쓰기 없는 닉네임·이메일·학교 이름·반려 메모): 목록 행, 상세 요약, 결과 상자가 넘치지 않는다. → Task 4, 5, 6
4. **증명서 뷰어가 그대로 동작한다**: 열람 링크는 누를 때만, 확대·회전, 이미지는 칸 안에서 스크롤(폭이 그림을 따라 늘어나는 되먹임 금지), PDF 틀. 확인·승인·반려 대화상자와 토스트가 새 머리 아래에서 가려지지 않는다. → Task 5, 6
5. **학적 인증 화면 모양이 안 바뀐다**: `onb-*` 분리 뒤 학적 인증 5화면의 클래스와 모양이 그대로이고, 관리자 상세에는 `onb-*`가 하나도 남지 않는다. → Task 5

## File Structure

| 파일 | 책임 |
| --- | --- |
| `src/features/admin/AdminHeader.tsx`, `AdminLayout.tsx` (새) | 관리자 머리, 관리자 라우트 묶음의 레이아웃 |
| `src/features/admin/adminShell.css` (새) | 관리자 머리, 인증 카드, 코드 칸(그리고 `ui.css`에 있던 `adm-qr`·`adm-secret`·`adm-warning`) |
| `src/app/router.tsx`, `RootLayout.tsx`, `RouteGuard.tsx`, `routeHandle.ts`(삭제) | 레이아웃 연결, 공통 머리·`ownHeader` 제거 |
| `src/pages/NotFoundPage.tsx` | 주석만 |
| `src/features/admin/{MfaSetupScreen,MfaVerifyScreen,MfaCodeForm,AdminMfaGate}.tsx` | 인증 카드 모양 |
| `src/features/admin/verifications/admin.css`, `VerificationListPage.tsx`, `VerificationDetailPage.tsx` | 목록·상세 모양, `onb-*` 분리 |
| `README.md`, 설계 문서 | 공통 머리 제거 반영, ④ 완료 |

## 준비

- [ ] `git checkout main && git pull && git checkout -b feat/design-admin`(이미 만들었으면 건너뜀)
- [ ] `npm ci && npm run check` 통과, 테스트 개수를 적는다(시작 기준 405개).
- [ ] 이 계획을 커밋한다: `docs: 관리자 화면 디자인 적용 계획 (#54)`

---

### Task 1: 관리자 머리와 관리자 레이아웃

**Files:** Create `src/features/admin/AdminHeader.tsx`, `AdminLayout.tsx`, `adminShell.css` · Modify `src/app/router.tsx`, `src/app/RouteGuard.tsx` · Test `src/features/admin/adminHeader.test.tsx`, `src/app/router.test.tsx`, `src/app/RouteGuard.test.tsx`

**Interfaces:** Produces: `AdminHeader()`(banner, "윱놀이 홈" 링크 하나, 글자 "관리자", h1 없음), `AdminLayout()`(`<AdminHeader />` + `<Outlet />`). 라우트: `RouteGuard access="admin"` 아래 `AdminLayout` 레이아웃 라우트(`handle: ownHeader` — Task 2에서 제거) 안에 `AdminMfaGate`.

- [ ] **Step 1: 실패하는 테스트**
  - `adminHeader.test.tsx`: `AdminHeader`를 `MemoryRouter`에 그리면 `banner` 안에 `link "윱놀이 홈"`(`href="/"`)과 글자 `관리자`가 있고 `heading`은 없다.
  - `router.test.tsx`(관리자 `admin`으로): 2단계 인증이 필요할 때(`MFA_REQUIRED`) `/admin/verifications`에서, 등록이 필요할 때(`MFA_SETUP_REQUIRED`), 관리자 404(`/admin/no-such-page`)에서 각각 `banner`가 하나이고 그 안에 `관리자` 글자가 있으며 "윱놀이 홈" 링크가 하나다. 인증 상태 확인이 끝나지 않는 동안(`new Promise(() => {})`)에도 같다.
  - `RouteGuard.test.tsx`: `renderRoutes('/admin/verifications', { status: 'loading' })`의 머리에 `관리자` 글자가 있다(관리자 주소의 확인 중 머리는 관리자 머리).
- [ ] **Step 2:** `npx vitest run src/features/admin src/app` → FAIL(관리자 머리 없음)
- [ ] **Step 3:** `AdminHeader`는 `<header className="adm-header">`에 흰 로고(`ubnori-wordmark-white.svg`)를 `paths.home` 링크(`aria-label="윱놀이 홈"`, `JacketHeader`와 같은 방식)로, 옆에 `<span>관리자</span>`. `adminShell.css`: 남색 바탕, 흰 글자, 높이 약 3.5rem, `border-bottom: 5px solid var(--color-gold)`, 머리 안 링크의 초점 테두리는 흰색, 안쪽 폭은 `--container-wide`. `router.tsx`의 `admin` 묶음에 `AdminLayout` 레이아웃 라우트를 `AdminMfaGate` 위에 끼우고 `handle: ownHeader`를 준다. `RouteGuard`의 확인 중 머리는 `access === 'admin'`이면 `<AdminHeader />`, 아니면 기존 `<JacketHeader />`.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `feat: 관리자 머리와 관리자 레이아웃 (#54)`

---

### Task 2: 공통 머리 제거

**Files:** Modify `src/app/RootLayout.tsx`, `src/app/router.tsx`, `src/app/RouteGuard.tsx`, `src/pages/NotFoundPage.tsx` · Delete `src/app/routeHandle.ts` · Test `src/app/router.test.tsx`, `src/app/RouteGuard.test.tsx`, `src/app/rootLayout.test.tsx`(새)

**Interfaces:** Consumes: Task 1. Produces: `RootLayout`은 머리를 그리지 않는다(토스트·세션 알림·`Outlet`만). `RouteGuard`의 확인 중 머리는 조건 없이 그린다. `RouteHandle`·`useOwnHeader`·`handle: ownHeader`는 없다.

- [ ] **Step 1: 실패하는 테스트**
  - `rootLayout.test.tsx`: `RootLayout`을 감싼 작은 라우트(본문만 있는 `/x`)를 그리면 `banner`가 없다(공통 머리가 없다).
  - `router.test.tsx`: `routes` 안 어디에도 `handle`이 남아 있지 않다(재귀로 훑는다).
  - 머리 하나 확인을 모든 화면으로 넓힌다: 기존 "로고 링크가 하나다" 표에 `paths.onboarding`(인증 전 회원), `paths.ranking`, `paths.me`, `/admin/verifications`(관리자, 인증 완료로 둔 응답)를 더한다.
  - 보호 이동(Review Focus 2): 일반 회원(`role: 'USER'`)이 `/admin/verifications`에 가면 로비로 가고 머리가 하나다. 비회원이 `/admin/verifications`에 가면 로그인으로 가고 머리가 하나다.
- [ ] **Step 2:** `npx vitest run src/app` → FAIL(공통 머리가 그려짐, `handle`이 남음)
- [ ] **Step 3:** `RootLayout`에서 머리와 `useOwnHeader`를 지운다. `router.tsx`에서 `ownHeader` 상수와 모든 `handle`을 지운다. `RouteGuard`는 확인 중에 항상 머리(관리자면 `AdminHeader`)를 그린다. `routeHandle.ts`를 지운다. `NotFoundPage`의 `withHeader` 설명은 "관리자 경로 아래에서는 `AdminLayout`이 머리를 그린다"로 고친다. 기존 테스트의 "공통 머리" 주석·이름을 현재 구조에 맞게 고친다.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `refactor: 남은 공통 머리를 없앰 (#54)`

---

### Task 3: 2단계 인증 화면 모양

**Files:** Modify `src/features/admin/{MfaSetupScreen,MfaVerifyScreen,MfaCodeForm,AdminMfaGate}.tsx`, `src/features/admin/adminShell.css`, `src/shared/ui/ui.css` · Test `src/features/admin/mfa.test.tsx`

- [ ] **Step 1: 실패하는 테스트**(`mfa.test.tsx`): 코드 입력 화면과 등록 화면의 인증 코드 칸에 안내 글 `000000`(`getByPlaceholderText`)이 있다. 두 화면의 `main`에 `adm-card` 클래스가 있다. 오류 화면(`AdminMfaGate`의 확인 실패)의 `main`에도 `adm-card`가 있다.
- [ ] **Step 2:** FAIL
- [ ] **Step 3:** 인증 화면의 `main`을 가운데 정렬된 흰 카드(`adm-card`: 폭 `min(100%, 25rem)`, 둥근 모서리, 안쪽 여백, 화면 가운데에 놓기)로 만들고, 제목(`h1`)은 제목 글꼴 26px 안팎이다. `MfaCodeForm`의 칸에 `placeholder="000000"`을 주고 `adm-code` 클래스로 가운데·큰 글자(1.375rem)·글자 사이 간격을 준다(입력 동작·검증은 그대로). `ui.css`에 있던 `adm-qr`·`adm-secret`·`adm-warning` 규칙을 `adminShell.css`로 옮긴다(관리자 전용이다). `LogoutButton`은 보조 버튼 그대로.
- [ ] **Step 4:** 이 단계의 모양은 Task 6의 실화면 측정으로 확인한다. `npm run check` 통과 → 커밋 `feat: 2단계 인증 화면에 시안 적용 (#54)`

---

### Task 4: 인증 심사 목록 모양

**Files:** Modify `src/features/admin/verifications/admin.css`, `VerificationListPage.tsx`

- [ ] **Step 1:** 바꾸기 전에 배포 빌드(`VITE_API_BASE_URL=http://localhost:8080 npm run build` 후 `npm run preview -- --port 5173`)와 로컬 백엔드로 목록을 390px·1280px에서 열어 시안과 다른 곳을 적는다.
- [ ] **Step 2:** 상태 탭은 네모난 버튼(둥근 모서리 `--radius-md`, 높이 `--tap-size`)으로, 선택은 남색 바탕에 흰 글자, 나머지는 흰 바탕에 남색 테두리와 글자. 목록 행은 흰 카드(둥근 모서리 `--radius-lg`, 테두리 없음), 닉네임은 굵게. 상태 배지: 심사 대기(`adm-badge--submitted`)는 `--color-warning-soft` 바탕·`--color-warning` 테두리·`--color-text` 글자, 승인은 `--color-success-soft`, 반려는 `--color-danger-soft`(지금 규칙 유지). 쪽 이동은 보조 버튼 그대로. 마크업은 바꾸지 않는다(`aria-current`, 목록·쪽 이동 이름 그대로).
- [ ] **Step 3: 실화면 확인**: 390px·1280px, 빈 목록, 쪽이 여러 개인 목록, 닉네임·학교 이름을 띄어쓰기 없는 60자로 바꿔(개발 서버 응답 변경) 360px에서 행이 넘치지 않는지 측정한다.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `feat: 인증 심사 목록에 시안 적용 (#54)`

---

### Task 5: 인증 심사 상세 모양과 학적 인증 클래스 분리

**Files:** Modify `src/features/admin/verifications/{VerificationDetailPage,DuplicateWarning,DocumentViewer}.tsx`(클래스 이름만), `admin.css` · Test `src/features/admin/verifications/review.test.tsx`

**Interfaces:** Produces: 관리자 클래스 `adm-summary`(신청 정보 카드), `adm-result`(처리 결과 상자), `adm-memo`(설명). 상세 화면에 `onb-*` 클래스는 없다.

- [ ] **Step 1: 실패하는 테스트**(`review.test.tsx`): 심사 대기 신청의 상세와 이미 처리된 신청(승인·반려+메모)의 상세 모두 화면 어디에도 `class`에 `onb-`가 들어간 요소가 없다(`document.querySelector('[class*="onb-"]')`가 `null`). 처리 결과 상자는 `adm-result`, 신청 정보는 `adm-summary`, 설명은 `adm-memo` 클래스를 가진다(`role="note"` 그대로).
- [ ] **Step 2:** FAIL(`onb-summary` 등이 남아 있다)
- [ ] **Step 3:** `VerificationDetailPage`의 `onb-summary`→`adm-summary`, `onb-notice`→`adm-result`, `onb-memo`→`adm-memo`. `admin.css`에 세 클래스를 정의한다: `adm-summary`는 흰 카드(둥근 모서리 `--radius-lg`, 줄 사이 구분선, 값은 오른쪽 정렬·긴 값 줄바꿈), `adm-result`는 흰 카드, `adm-memo`는 줄바꿈 보존·긴 값 줄바꿈. 증명서 고르는 카드(`adm-doc`), 중복 경고(`adm-dup--danger`: 위험색 바탕에 2px 위험색 테두리, 둥근 모서리 `--radius-lg`), 뷰어 도구줄 버튼, 증명서 안내 틀(점선)을 시안에 맞춘다. 뷰어의 폭·스크롤 규칙(`adm-image-frame`의 `min-width: 0`, `max-height`, `overflow`)과 주석은 그대로 둔다.
- [ ] **Step 4:** `onboarding.css`에는 관리자 쪽에서 쓰던 규칙을 따로 지우지 않는다(학적 인증 화면이 같은 이름을 쓴다). `npm run check` 통과 → 커밋 `feat: 인증 심사 상세에 시안 적용, 학적 인증 클래스와 분리 (#54)`

---

### Task 6: 마무리 확인과 문서

**Files:** Modify `README.md`, `docs/superpowers/specs/2026-12-01-design-apply-design.md`

- [ ] **Step 1: 문서**: README의 디자인 시스템 절에서 `ownHeader`·공통 머리 설명을 지우고 "모든 화면이 자기 머리를 그린다(관리자는 `AdminLayout`의 `AdminHeader`). 로그인 확인 중의 머리는 `RouteGuard`가 그린다"로 고친다. 관리자 클래스 분리(`adm-summary` 등)와 `adminShell.css`를 적는다. 설계 문서 5절 ④와 1절 상태를 "①~④ 완료"로 고친다.
- [ ] **Step 2: 실화면 측정**(배포 빌드 + 로컬 백엔드, 390px·360px·320px·1280px). 확인용 관리자는 가입한 계정을 DB에서 `UPDATE users SET account_status='ACTIVE', role='ADMIN' WHERE email=…`로 바꾸고, 2단계 인증 등록 화면에 보인 비밀키로 6자리 코드를 브라우저 안에서 계산해 입력한다(`crypto.subtle` HMAC-SHA1, 30초 간격). 심사 대기 신청은 다른 확인용 계정으로 실제로 만든다. 각 화면에서 잰다:
  - 머리 하나·"윱놀이 홈" 링크 하나·h1 하나, 가로 넘침 없음(등록, 코드 입력, 목록, 상세, 관리자 404)
  - 로그인 확인 중(느리게 만든 응답)과 2단계 인증 확인 중에도 머리가 있다
  - 일반 회원이 `/admin/verifications`에 가면 로비, 비회원이면 로그인 화면(머리 하나)
  - 긴 값(60자 무공백 닉네임·이메일·학교, 반려 메모 70자)이 360px에서 목록 행·상세 요약·결과 상자에서 칸 안에 들어간다
  - 증명서 열람: 눌러야 링크가 요청되고(네트워크 확인), 확대·회전, 큰 그림이 칸 안에서 스크롤되고 폭이 늘어나지 않는다. 승인·반려 대화상자가 머리에 가려지지 않고, 취소·바깥 눌러 닫기·초점이 그대로, 승인/반려 뒤 토스트가 보인다
  - 학적 인증 5화면(390px)이 이전 PR 결과와 같다(모양 회귀 없음)
  - 키보드 이동: 머리 로고 초점이 흰색, 탭·행·버튼 초점이 보인다
  - 배포 빌드 첫 화면 글꼴 합계 ≤ 600,000바이트(변경 없음 확인), CSS gzip 크기
- [ ] **Step 3:** 확인용 계정·동의·신청·업로드·토큰·관리자 2단계 인증 등록 기록을 지우고, 서버를 끄고, `launch.json`을 되돌린다. `npm run check` 통과 → 커밋 `docs: 관리자 화면 디자인 적용 문서 정리 (#54)`
