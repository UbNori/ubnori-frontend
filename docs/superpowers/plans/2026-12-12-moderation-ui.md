# 신고 UI와 관리자 신고 처리 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결과 화면과 지난 판에서 상대를 신고하고, 관리자가 신고 목록·상세에서 조치하고 정지를 해제한다.

**Architecture:** 회원용 신고는 새 `features/moderation`(버튼이 창을 열 때만 창을 띄운다). 관리자 화면은 `features/admin/reports`에 인증 심사 화면과 같은 모양으로 둔다. 서버는 고치지 않는다.

**Tech Stack:** React, TypeScript, React Router, TanStack Query, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-12-moderation-ui-design.md`

## Global Constraints

- 요청은 `api`(`@/shared/api`), 주소는 `paths`, 시각은 `formatDateTime`, 창은 `Modal`, 알림은 `useToast`.
- 사유: `OFFENSIVE_NICKNAME` 불쾌한 닉네임, `BAD_MANNERS` 비매너, `CHEATING` 부정행위, `IMPERSONATION` 타교생·도용 의심, `OTHER` 기타(설명 필수). 설명 500자까지.
- 상태: `OPEN` 대기, `RESOLVED` 조치, `DISMISSED` 기각. 조치: `SUSPEND` 정지, `RESET_NICKNAME` 닉네임 변경.
- 서버가 모르는 값을 주면 `알 수 없음`으로 보이고 화면이 깨지지 않는다. `null`·`undefined` 글자가 보이지 않는다.
- 커밋 메시지는 한국어, `(#25)`로 끝내고 `Co-Authored-By` 줄을 넣지 않는다. 커밋 전에 `npx prettier --write`.

## Review Focus

1. 상태 탭을 바꿨는데 앞 상태의 목록이 새 탭 아래 보인다. 기대: 안 보인다. → Task 3.
2. 한 신고에서 연 확인 창이 다른 신고 상세로 옮겨도 남아 엉뚱한 신고를 처리한다. 기대: 닫힌다. → Task 4.
3. 결과 화면에서 연 신고 창이 다른 판으로 넘어가도 남아 앞 입력이 새 판에 간다. 기대: 닫힌다. → Task 2.
4. 모르는 사유·상태 값에 목록이 깨진다. 기대: `알 수 없음`. → Task 3.
5. 상대 닉네임이 없는 지난 판의 신고 창에 `null`이 보인다. 기대: `알 수 없는 상대`. → Task 2.

---

### Task 1: 신고 창

**Files:**
- Create: `src/features/moderation/{reportApi.ts,ReportButton.tsx,ReportDialog.tsx,report.css}`
- Test: `src/features/moderation/report.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  // reportApi.ts
  export type ReportReason = 'OFFENSIVE_NICKNAME' | 'BAD_MANNERS' | 'CHEATING' | 'IMPERSONATION' | 'OTHER';
  export const reportReasons: { value: ReportReason; label: string }[];   // 위 순서
  export const reportReasonLabel: (reason: string) => string;             // 모르면 '알 수 없음'
  export const REPORT_MEMO_MAX = 500;
  export function createReport(body: { gameId: string; reason: ReportReason; memo?: string }): Promise<unknown>;
  // ReportButton.tsx — 누르면 ReportDialog를 띄운다. 닫으면 창은 사라진다(입력이 남지 않는다).
  export function ReportButton(props: {
    gameId: string;
    opponent: string;            // 창 제목에 쓴다
    children: ReactNode;         // 버튼 글자
    'aria-label'?: string;
  }): JSX.Element;
  ```
  `ReportButton`만 그릴 때는 QueryClient·Toast가 필요 없다(창 안에서만 쓴다).

창: 제목 `{opponent} 님을 신고할까요?`, 사유 라디오(`<fieldset>` 범례 `신고 사유`), `TextArea` 라벨 `설명`, 단추 `취소`·`신고하기`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `QueryClientProvider` + `ToastProvider` 안에 `<ReportButton gameId="g1" opponent="이모b">상대 신고</ReportButton>`를 그리고 `vi.spyOn(api, 'post')`로 서버를 흉내 낸다.
  - `사유를 고르지 않으면 보내지 않고 알린다`: `신고하기` → `신고 사유를 골라 주세요.`, post 0번.
  - `기타는 설명이 있어야 한다`: `기타` + 공백만 → `기타일 때는 설명을 적어 주세요.`, post 0번.
  - `고른 사유와 다듬은 설명을 보내고 창을 닫는다`: `기타` + `"  욕설  "` → `expect(post).toHaveBeenCalledWith('/api/reports', { gameId: 'g1', reason: 'OTHER', memo: '욕설' })`, 창 없음, `신고를 접수했어요.`
  - `설명이 비면 memo를 빼고 보낸다`: `비매너` → `{ gameId: 'g1', reason: 'BAD_MANNERS' }`.
  - `이미 신고한 판이면 창을 닫고 서버 문구를 알린다`: `new ApiError(409, 'REPORT_ALREADY_SUBMITTED', '이미 이 판의 상대를 신고했습니다.')`.
  - `그 밖의 실패는 창과 입력을 남긴다`: 404 `REPORT_GAME_NOT_FOUND`의 문구가 창 안 `alert`, 고른 사유와 설명이 그대로; `INVALID_INPUT` + `[{ field: 'memo', reason: '설명은 500자 이하여야 합니다.' }]`는 설명 칸의 오류.
  - `보내는 동안에는 두 번 보내지 않는다`: 끝나지 않는 Promise → 두 번 눌러 post 1번.
  - `다시 열면 입력이 비어 있다`: 고르고 `취소` → 다시 열기 → 선택 없음, 설명 빈 칸.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/moderation` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.**
- [ ] **Step 4: 통과를 확인한다.** Run: 같은 명령 → PASS.
- [ ] **Step 5: 커밋한다.** `git add src/features/moderation && git commit -m "feat: 상대 신고 창 (#25)"`

---

### Task 2: 결과 화면과 지난 판의 신고 버튼

**Files:**
- Modify: `src/features/game/play/ResultPanel.tsx`, `src/features/mypage/MyGameList.tsx`, 각 CSS
- Test: `src/features/game/play/resultPanel.test.tsx`, `src/features/mypage/myGameList.test.tsx`

**Interfaces:**
- Consumes: `ReportButton`.
- `ResultPanel`의 `game`은 `Pick<GameState, 'gameId' | 'mySeat' | 'winnerSeat' | 'endReason'>`(기존 테스트의 `win` 등에 `gameId: 'g1'`을 넣는다).

규칙: 결과 화면은 `record.status === 'ready'`이고 내 자리를 알고 상대가 기록에 있을 때만 `상대 신고`를 버튼 줄 아래에 둔다. `key={game.gameId}`. 지난 판은 줄마다 글자 `신고`, `aria-label`은 `신고: {상대} {날짜}`(날짜가 없으면 상대까지만), 상대를 모르면 `알 수 없는 상대`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - 결과: `기록이 있으면 상대 신고를 누를 수 있다`(창 제목 `봇상대 님을 신고할까요?`); `기록을 못 받았거나 불러오는 중이면 버튼이 없다`(`idle`·`loading`·`unavailable`); `내 자리를 모르면 버튼이 없다`; `다른 판으로 바뀌면 열어 둔 창이 닫힌다`(`gameId`만 바꿔 rerender → 창 없음).
  - 지난 판: `줄마다 신고 버튼이 있고 그 판을 신고한다`(`신고: 상대a 6월 15일`을 눌러 `비매너` → `{ gameId: 'a', reason: 'BAD_MANNERS' }`, `ToastProvider`를 씌운다); `상대를 모르면 알 수 없는 상대로 신고한다`(창 제목 `알 수 없는 상대 님을 신고할까요?`, `null` 글자 없음).
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/resultPanel.test.tsx src/features/mypage` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.**
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features src/pages` → PASS(기존 결과·게임·마이페이지 테스트 포함). `npm run typecheck` → 오류 없음.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 결과 화면과 지난 판에서 상대 신고 (#25)"`

---

### Task 3: 관리자 신고 목록

**Files:**
- Create: `src/features/admin/reports/{api.ts,labels.ts,ReportListPage.tsx,ReportDetailPage.tsx(빈 틀),reports.test.tsx}`, `src/features/admin/accountStatusLabel.ts`
- Modify: `src/app/{paths,router}.tsx|ts`, `src/features/admin/{AdminHeader.tsx,adminShell.css}`, `verifications/VerificationDetailPage.tsx`(계정 상태 이름을 옮긴 곳에서 가져온다)

**Interfaces:**
- Consumes: `ReportReason`, `reportReasonLabel`.
- Produces:
  ```ts
  export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';
  export type ReportAction = 'SUSPEND' | 'RESET_NICKNAME';
  export type ResolveAction = ReportAction | 'DISMISS';
  export interface ReportedUser { userId: number; nickname: string; accountStatus: AccountStatus }
  export interface ReportSummary {
    id: number; reason: ReportReason; status: ReportStatus; action: ReportAction | null;
    reporterNickname: string; target: ReportedUser; createdAt: string;
  }
  export interface ReportDetail extends ReportSummary {
    memo: string | null; targetSchool: string | null; targetReportCount: number;
    game: { gameId: string; mode: GameMode; endReason: EndReason; startedAt: string; endedAt: string } | null;
    handledByNickname: string | null; handledAt: string | null;
  }
  export const reportListKey: (status: ReportStatus, page: number) => readonly ['admin','reports','list',ReportStatus,number];
  export const reportDetailKey: (id: number) => readonly ['admin','reports','detail',number];
  export function useReportList(status: ReportStatus, page: number);   // page는 0부터, size 20
  // paths
  adminReports: '/admin/reports', adminReport: (id) => `/admin/reports/${id}`
  ```
  목록의 `placeholderData`는 `keepWhenOnlyLastPartChanged(queryKey)`(쪽을 넘길 때만 앞 목록을 남긴다), `staleTime: 0`. 모르는 상태·조치 이름은 `알 수 없음`.

화면: 제목 `신고`, 탭 `대기`·`조치`·`기각`, `{상태} {N}건 · 오래된 신고부터`, 줄은 대상 닉네임·사유 / `신고자 {닉네임}`·시각·조치 배지·대상이 `SUSPENDED`면 `정지 중`. 빈 목록 `대기 중인 신고가 없어요.` / `{상태}한 신고가 없어요.` 관리자 머리에 `<nav aria-label="관리자 메뉴">`와 `학적 심사`·`신고` `NavLink`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `renderRoutes('/admin/reports', { auth: member('ACTIVE'), role: 'ADMIN' })`, `api.get`을 경로로 가른다(인증 심사 `review.test.tsx`의 `mockServer`처럼, 2단계 인증을 마친 상태).
  - `대기 신고를 줄로 보이고 상세로 간다`: 대상·`비매너`·`신고자 윷꾼`·링크 `/admin/reports/3`, 요청 query `{ status: 'OPEN', page: 0, size: 20 }`.
  - `상태와 쪽은 주소를 따른다`: `?status=RESOLVED&page=2` → query `{ status: 'RESOLVED', page: 1, size: 20 }`, 조치 배지 `정지`, `정지 중`.
  - `탭을 바꾸면 앞 상태의 목록을 남기지 않는다`: 두 번째 응답을 끝내지 않고 `조치` 누르기 → 앞 대상 닉네임이 없다.
  - `모르는 사유는 알 수 없음으로 보인다`: `reason: 'NEW_REASON'`.
  - `빈 목록`·`실패하면 다시 시도`.
  - `머리에서 학적 심사와 신고를 오간다`: `신고` 링크에 `aria-current="page"`, `학적 심사` 링크 `href="/admin/verifications"`.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/admin` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.**
- [ ] **Step 4: 통과를 확인한다.** Run: 같은 명령 → PASS(인증 심사·MFA 테스트 포함).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 관리자 신고 목록 (#25)"`

---

### Task 4: 상세·조치·정지 해제

**Files:**
- Create: `src/features/admin/reports/ReportActions.tsx`
- Modify: `reports/{ReportDetailPage.tsx,api.ts,reports.test.tsx}`

**Interfaces:**
- Produces:
  ```ts
  export function useReportDetail(id: number);                 // 숫자가 아니면 묻지 않는다, staleTime 0
  export function useResolveReport(id: number);                // POST /api/admin/reports/{id}/resolve {action} → ReportDetail
  export function useUnsuspend(reportId: number, userId: number); // POST /api/admin/users/{userId}/unsuspend → ReportedUser
  ```
  처리 성공: 상세 캐시를 응답으로 바꾸고 목록을 무효화. 해제 성공: 상세와 목록을 무효화.

화면: 제목 `신고 #{id}`, `상태`·`사유`·`설명`(없으면 줄 없음)·`신고자`·`대상`·`학교`(없으면 `없음`)·`계정 상태`·`받은 신고 {N}건`·`판`(`빠른 대전 · {끝난 이유} · 시작~끝`, 없으면 `판 기록이 없어요`). 대기면 `정지`·`닉네임 변경`·`기각`, 아니면 `{조치 또는 기각} · {관리자} · {때}`. 대상이 `SUSPENDED`면 `정지 해제`. 단추마다 확인 창(제목 `정지할까요?`·`닉네임을 바꿀까요?`·`기각할까요?`·`정지를 풀까요?`, 본문은 설계의 "무엇이 바뀌는지"). 끝난 이유 문구는 `END_REASONS`. 컴포넌트는 `key={id}`로 다시 만든다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `상세를 보인다`: 설명·`받은 신고 2건`·`가야대학교`·`빠른 대전`, `game: null`·`targetSchool: null`·`memo: null`이어도 `null` 글자가 없다.
  - `확인한 뒤에만 조치를 보낸다`(`it.each`: 정지→`SUSPEND`, 닉네임 변경→`RESET_NICKNAME`, 기각→`DISMISS`): 창의 `취소`는 post 0번, 확인은 `toHaveBeenCalledWith('/api/admin/reports/3/resolve', { action })`, 응답 상세(`RESOLVED`)가 보이고 조치 단추가 사라진다.
  - `이미 정지된 대상의 정지 창은 신고만 끝난다고 알린다`.
  - `처리한 신고는 누가 언제 무엇을 했는지 보인다`.
  - `정지된 대상은 처리한 신고에서도 해제할 수 있다`: `toHaveBeenCalledWith('/api/admin/users/10/unsuspend')`, 상세를 다시 받는다.
  - `다른 관리자가 먼저 처리했으면 알리고 새로 받는다`(`REPORT_ALREADY_HANDLED`, `USER_NOT_SUSPENDED`): 창 닫힘, 상세 get 2번.
  - `관리자 대상 거절은 창에 보인다`(`CANNOT_SANCTION_ADMIN` 문구가 창 안 `alert`).
  - `없는 번호와 숫자가 아닌 주소`: `신고를 찾을 수 없어요`, 뒤의 경우 상세 get 0번. `500이면 다시 시도`.
  - `다른 신고로 옮기면 열어 둔 확인 창이 닫힌다`: `/admin/reports/3`에서 `정지` 창을 연 뒤 `router.navigate('/admin/reports/4')` → 창 없음.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/admin/reports` → Expected: FAIL.
- [ ] **Step 3: 구현한다.**
- [ ] **Step 4: 통과를 확인한다.** Run: 같은 명령 → PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 신고 상세와 조치·정지 해제 (#25)"`

---

### Task 5: 전체 검사와 실서버 확인

- [ ] `npm run check` → 종료 코드 0. 테스트 수를 센다.
- [ ] Review Focus 1·2·3의 방어(`keepWhenOnlyLastPartChanged`, 상세의 `key`, 신고 버튼의 `key`)를 하나씩 빼 해당 테스트가 실패하는지 보고 되돌린다.
- [ ] 임시 DB(docker MySQL 3307)에 붙인 백엔드(main)와 프런트 개발 서버로: 지난 판에서 신고 → 결과 화면에서 신고 → 관리자 2단계 인증 → 목록·상세 → 정지 → 정지당한 쪽이 로그인 화면으로 밀려남 → 해제 → 다시 로그인 → 닉네임 변경 → 기각. 375px 폭에서 신고 창·목록·상세가 넘치지 않는다.
- [ ] 만든 DB·Redis 키(전후 비교)·서버·컨테이너·임시 파일을 정리한다.
