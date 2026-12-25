# 학적 상태 변경 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 인증을 마친 회원이 화면에서 학적 상태 변경을 신청하고, 마이페이지와 관리자 화면이 그 신청을 보여 준다.

**Architecture:** 서버 응답의 `current`·`request.type`을 타입에 더하고, 마이페이지·게임 화면은 `current`를 읽는다. 증명서 올리기 조각을 온보딩에서 떼어 새 화면 `/me/academic-status`와 함께 쓴다.

**Tech Stack:** React 19, react-router, TanStack Query, Vite, Vitest + Testing Library

**Spec:** `docs/superpowers/specs/2026-12-25-status-change-ui-design.md`

## Global Constraints

- 학교는 바꾸지 않는다. 바꿀 상태 선택지는 지금과 다른 두 개만.
- 학적 상태 문구는 `academicStatusOptions`(재학·휴학·졸업), 화살표는 ` → `.
- 온보딩 화면의 모습과 동작은 바꾸지 않는다(기존 온보딩 테스트를 고치지 않고 통과).
- 화면 문구·테스트 이름·커밋 메시지는 한국어. 커밋은 `(#24)`로 끝내고 attribution 줄을 넣지 않는다.
- 새 CSS는 기존 토큰(`var(--space-*)` 등)을 쓴다. 공용 버튼 모양을 화면 CSS로 덮지 않는다.
- 커밋 전 `npm run format`, 확인은 `npm run check`.

## Review Focus

1. 변경 심사 중에 게임에 들어간다. 기대: 내 학교 와펜이 그대로다. → Task 1
2. `변경 신청하기`를 연달아 누른다. 기대: 신청은 한 번만 간다. → Task 2
3. 파일을 올린 뒤 바꿀 상태를 다시 고른다. 기대: 파일은 남고 마지막에 고른 상태로 신청한다. → Task 2
4. 다른 창에서 이미 신청했는데 여기서 또 보낸다(409). 기대: 문장을 보여 주고 심사 중 안내로 바뀐다. → Task 2
5. 관리자가 처리가 끝난 변경 신청을 연다. 기대: `휴학 → 휴학` 같은 표시가 없다. → Task 3

---

### Task 1: `current`를 읽는 마이페이지와 게임 화면

**Files:**
- Modify: `src/features/onboarding/statusApi.ts`, `src/features/mypage/MyProfile.tsx`, `src/features/mypage/mypage.css`, `src/features/game/play/useGameLooks.ts`, `src/app/paths.ts`
- Test: `src/features/mypage/myProfile.test.tsx`, `src/features/game/play/useGameLooks.test.tsx`, `src/pages/myPage.test.tsx`(목 응답에 `current`), `gamePage.test.tsx`·`withdraw.test.tsx` 등 현황 목이 있는 테스트

**Interfaces:**
- Produces: `type VerificationType = 'INITIAL' | 'STATUS_CHANGE'`; `interface CurrentSchool { universityId: number; universityName: string; academicStatus: AcademicStatus }`; `MyVerification.current: CurrentSchool | null`; `VerificationRequestInfo.type: VerificationType`; `paths.academicStatus = '/me/academic-status'`.

- [ ] **Step 1: 실패하는 테스트** (`myProfile.test.tsx`의 `approved()`에 `current`를 더한다)

```ts
'변경 대기 중에도 지금 학교·상태를 보이고 재학 → 휴학을 알린다'
  // current ENROLLED, request {type:'STATUS_CHANGE', status:'SUBMITTED', academicStatus:'ON_LEAVE'}
  // '가야대학교 · 재학', '학적 상태 변경 심사 중', '재학 → 휴학', 링크 '학적 상태 바꾸기' 없음
'변경이 반려되면 사유·설명과 다시 신청 링크를 보인다'
  // rejectReasonText.UNREADABLE, '설명: 흐릿해요', 링크 '다시 신청' href=/me/academic-status, '학적 상태 바꾸기' 없음
'바꿀 수 있으면 학적 상태 바꾸기 링크가 있다'            // 승인 상태, href=/me/academic-status
'current가 없으면 학교도 바꾸기 링크도 없다'            // current:null
'최초 인증 신청의 상태는 변경 안내를 띄우지 않는다'       // type INITIAL, APPROVED → '심사 중' 없음
```
`useGameLooks.test.tsx`: `변경 신청이 대기 중이어도 내 학교는 current의 학교다`(request.status SUBMITTED, current 있음 → 한울).

- [ ] **Step 2: 실패 확인** — `npx vitest run src/features/mypage src/features/game/play/useGameLooks`, Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현** — `MyProfile`의 `approvedSchool`을 `current`를 읽는 `currentSchool`로 바꾼다(`current` 키가 없으면 지금처럼 `'invalid'`). 변경 안내는 `request.type === 'STATUS_CHANGE'`이고 상태가 SUBMITTED/REJECTED일 때만. 링크는 `ButtonLink`. `useGameLooks`는 `data?.current`를 `useSubmittedSchool`에 넘긴다.
- [ ] **Step 4: 통과 확인** — `npm run check`, Expected: PASS
- [ ] **Step 5: 커밋** `feat: 마이페이지에 지금 학적 상태와 변경 신청 현황 (#24)`

### Task 2: 변경 신청 화면

**Files:**
- Create: `src/features/onboarding/DocumentPicker.tsx`, `src/features/mypage/AcademicStatusForm.tsx`, `src/pages/AcademicStatusPage.tsx`, `src/pages/academicStatusPage.test.tsx`
- Modify: `src/features/onboarding/UploadStep.tsx`, `src/app/router.tsx`(`active` 가드 아래 `me/academic-status`)

**Interfaces:**
- Consumes: Task 1의 타입·`paths.academicStatus`; `useApplyVerification()`, `useDocumentUploads()`, `useConsents()`, `ConsentStep`
- Produces: `DocumentPicker({ uploads, busy, onPick }: { uploads: ReturnType<typeof useDocumentUploads>; busy: boolean; onPick: () => void })`(파일 선택·문제·목록); `PrivacyNotice()`; `uploadState(items: UploadItem[]): { ready: boolean; hint: string | null }`; `AcademicStatusForm({ current }: { current: CurrentSchool })`

- [ ] **Step 1: 실패하는 테스트** (`renderRoutes('/me/academic-status', { auth: member('ACTIVE') })`, `putFile`은 `uploadStep.test.tsx`처럼 목)

```ts
'학교와 지금 상태를 보이고 다른 두 상태만 고를 수 있다'     // radio '휴학'·'졸업' 있고 '재학' 없음
'상태를 고르고 증명서를 올려야 신청 버튼이 열린다'
'신청하면 고른 상태·지금 학교·파일 키를 보내고 마이페이지로 간다'
  // post('/api/verifications', {universityId, academicStatus:'ON_LEAVE', documentKeys:[…]}), pathname '/me'
'올린 뒤 상태를 바꾸면 파일은 남고 마지막 상태로 신청한다'
'신청을 연달아 눌러도 한 번만 보낸다'
'이미 심사 중이라고 하면 문장을 보이고 심사 중 안내로 바뀐다' // 409 VERIFICATION_IN_REVIEW 뒤 GET이 SUBMITTED
'대기 중에 들어오면 폼 대신 심사 중 안내와 마이페이지 링크'
'current가 없으면 바꿀 수 없다는 안내'
'약관 동의가 필요하면 동의 화면을 먼저 보인다'              // heading '약관에 동의해 주세요'
'현황을 못 받으면 오류와 다시 시도'
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/pages/academicStatusPage`, Expected: FAIL (라우트 없음 → 404 화면)
- [ ] **Step 3: 구현** — `UploadStep`의 파일 고르기·목록·개인정보 안내를 `DocumentPicker.tsx`로 옮기고(마크업·클래스 그대로, `onboarding.css` import) `UploadStep`이 그것을 쓴다. 화면 머리는 `JacketHeader title="학적 상태 바꾸기" back={{ to: paths.me, label: '마이페이지' }}`. 오류 `VERIFICATION_IN_REVIEW`·`SAME_ACADEMIC_STATUS`·`UNIVERSITY_CHANGE_NOT_ALLOWED`는 `toast`로 보이고 `verificationKey`를 무효화, `CONSENT_REQUIRED`는 `consentKey`를 무효화. 성공하면 `toast.show('변경 신청을 보냈어요.', 'success')` 뒤 `paths.me`로.
- [ ] **Step 4: 통과 확인** — `npm run check`, Expected: PASS, 온보딩 테스트는 고치지 않는다
- [ ] **Step 5: 커밋** `feat: 학적 상태 변경 신청 화면 (#24)`

### Task 3: 관리자 화면의 종류 구분

**Files:**
- Modify: `src/features/admin/verifications/api.ts`, `labels.ts`, `VerificationListPage.tsx`, `VerificationDetailPage.tsx`, `ReviewActions.tsx`
- Test: `src/features/admin/verifications/review.test.tsx`

**Interfaces:**
- Consumes: `VerificationType`
- Produces: `VerificationSummary.type`, `VerificationDetail.type`, `applicant.academicStatus: AcademicStatus | null`; `typeLabel: Record<VerificationType, string>` = `최초`/`변경`

- [ ] **Step 1: 실패하는 테스트** (픽스처에 `type: 'INITIAL'`, `applicant.academicStatus: null`)

```ts
'목록은 최초와 변경을 구분한다'
'대기 중인 변경 신청의 상세는 신청 종류와 재학 → 휴학을 보인다'
'처리가 끝난 변경 신청은 화살표 없이 신청한 상태만 보인다'
'ACTIVE인 변경 신청자는 경고가 없고, 정지면 경고한다'
'최초 신청은 심사 중이 아니면 지금처럼 경고한다'   // 기존 테스트가 있으면 그대로 둔다
'변경 승인 확인 문구는 상태가 바뀐다고 알린다'
  // '윷꾼님의 학적 상태를 재학에서 휴학으로 바꿔요. 학교와 계정 상태는 그대로예요.', '확정돼요' 없음
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/features/admin/verifications`, Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현** — 경고에 필요한 계정 상태는 `type === 'STATUS_CHANGE' ? 'ACTIVE' : 'UNDER_REVIEW'`. `재학 → 휴학`은 대기 중인 변경 신청이고 `applicant.academicStatus`가 있을 때만.
- [ ] **Step 4: 통과 확인** — `npm run check`, Expected: PASS
- [ ] **Step 5: 커밋** `feat: 관리자 심사 화면의 최초·변경 구분 (#24)`
