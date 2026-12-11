# 로비 학교 순위·내 전적 요약 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 로비 시작 패널 아래에 "내 카드"(닉네임·학교·내 순위·MMR·최근 10판 승패)와 "이번 시즌 학교 순위"(상위 3곳·내 학교 줄·전체 보기)를 보인다.

**Architecture:** 새 `LobbyMyCard`·`LobbySchoolTop` 두 구역이 각자 데이터를 불러 각자의 상태(불러오는 중·실패·비어 있음)를 그린다. 기존 `useSchoolRanking`·`usePlayerRanking`에 `fresh` 옵션을 더하고, 최근 전적은 새 `useMyRecent`로 읽는다. `LobbyPage`가 로비(대기 아닌) 화면에서만 `LobbyHome` 아래에 그린다. 서버 변경 없음.

**Tech Stack:** React 19, react-router 7, TanStack Query, Vitest + Testing Library, `src/styles/tokens.css` 토큰.

**Spec:** `docs/superpowers/specs/2026-12-11-lobby-standings-design.md`

## Global Constraints

- 화면 문구는 한국어이고 아래 문구를 **글자 그대로** 쓴다(테스트가 그 문구로 찾는다).
- CSS는 `var(--…)` 토큰만(hex 금지), 새 클래스는 `.ub-lobby__*`로 `src/features/match/lobby.css`에.
- 한 구역의 실패·로딩이 다른 구역과 시작 버튼에 영향을 주면 안 된다.
- 쿼리 키에 회원 번호(`useAuth().auth?.userId ?? null`)를 넣는다.
- 커밋 메시지는 한국어, 끝에 `(#20)`. **`Co-Authored-By`·"Generated with" 줄은 쓰지 않는다**(사용자 규칙).
- 검증: `npx vitest run <파일>`, 전체는 `npm run check`.

## 문구 표

**내 카드** `<section aria-label="내 카드">`: 닉네임(`useAuth().auth.nickname`)과, 내 학교를 알면(`useSchoolRanking('season').data.me`) `SchoolBadge`+`me.university.name`. 그 아래 줄 둘(각자 상태):

| 줄 | 상태 | 문구 |
|---|---|---|
| 순위 (`usePlayerRanking('all', 0, {fresh:true})`) | 불러오는 중 | `불러오는 중이에요` |
| | 실패 | `불러오지 못했어요` + 버튼 `다시 시도`(접근 이름 `내 순위 다시 시도`) |
| | `me === null` 또는 `me.rank === null` | `아직 순위가 없어요` |
| | 그 밖 | `내 순위 {rank}위 · MMR {mmr}` |
| 전적 (`useMyRecent()`) | 불러오는 중 | `불러오는 중이에요` |
| | 실패 | `불러오지 못했어요` + 버튼 `다시 시도`(접근 이름 `최근 전적 다시 시도`) |
| | 판 0개 | `아직 둔 판이 없어요` |
| | 그 밖 | `최근 {N}판 {W}승 {L}패` (N = 센 판 수, 최대 10) |

**학교 순위** `<section aria-labelledby>` 제목 `이번 시즌 학교 순위`(`useSchoolRanking('season', {fresh:true})`):

| 상태 | 문구 |
|---|---|
| 불러오는 중 | `불러오는 중이에요` |
| 실패 | `불러오지 못했어요` + 버튼 `다시 시도`(접근 이름 `학교 순위 다시 시도`) |
| 순위 있는 학교 0곳 | `아직 순위에 오른 학교가 없어요` |
| 있음 | `<ol>`에 `entries` 중 `rank`가 숫자인 앞 3곳: `{rank}` · `SchoolBadge` · `{shortName}` · `{formatWinRate(winRate)}`. 내 학교 줄은 `aria-current="true"`와 글자 `내 학교` |
| 항상(불러온 뒤) | 내 학교 요약 한 줄 `mySchoolSummary(me, minGames, 'season')`(규칙은 Task 4), 링크 `전체 보기`(→ `paths.ranking`) |

## Review Focus

1. 방금 끝난 판의 MMR·순위·승패가 반영 안 된 옛 값으로 보인다 → Task 2(`fresh`)·Task 3·Task 5가 캐시된 값이 있어도 다시 부름을 테스트한다.
2. 한 구역 실패가 시작 버튼·다른 구역을 깨뜨린다 → Task 5.
3. `0위`·`0승 0패`·`null`·`undefined`가 보이거나 빈 줄이 남는다 → Task 3·4 단언.
4. 계정을 바꿨는데 앞 사람의 전적·학교가 보인다 → Task 1(키)·Task 3.
5. "랭킹 보기"와 "전체 보기"가 겹친다 → Task 5.
6. 카드와 순위 구역이 같은 학교 순위를 두 번 요청한다 → Task 5(요청 한 번).

---

### Task 1: 최근 전적 읽기

**Files:**
- Create: `src/features/game/record/myRecentApi.ts`
- Test: `src/features/game/record/myRecentApi.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export type RecentResult = 'WIN' | 'LOSE';
  export const RECENT_SIZE = 10;
  export function getMyRecent(signal?: AbortSignal): Promise<RecentResult[]>;
  export function summarizeRecent(results: RecentResult[]): { games: number; wins: number; losses: number };
  export function useMyRecent(): UseQueryResult<RecentResult[]>; // 키 ['my-recent', userId], staleTime 0
  ```
  `getMyRecent`는 `api.get('/api/games/me', { signal, query: { page: 0, size: RECENT_SIZE } })`의 `items`에서 `result`가 `'WIN'`/`'LOSE'`인 줄만 순서대로 돌려준다(그 밖의 값은 버린다). `items`가 배열이 아니면 `Error('INVALID_RECENT')`. 재시도: `INVALID_RECENT`는 안 하고 그 밖엔 `shouldRetry`(`@/shared/api/queryClient`).

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 요청 주소·`query`·`signal`; 응답 `{ items: [{result:'WIN'},{result:'LOSE'},{result:'DRAW'},{},null], … }` → `['WIN','LOSE']`; `items`가 없거나 문자열이면 `INVALID_RECENT`; `summarizeRecent(['WIN','WIN','LOSE'])` → `{games:3,wins:2,losses:1}`, 빈 배열 → 전부 0; `useMyRecent`: `renderRanking`(`@/features/ranking/testing`)으로 그려 응답 후 데이터가 보이고, **캐시에 값이 있어도 마운트마다 다시 부른다**(같은 `QueryClient`에 `['my-recent',1]`을 미리 넣고 요청 1번을 확인), 다른 `userId`는 다른 캐시.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/record/myRecentApi.test.tsx` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.** 위 인터페이스 그대로.
- [ ] **Step 4: 통과를 확인한다.** Run: 같은 명령 → Expected: PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 로비용 최근 전적 읽기 (#20)"`

---

### Task 2: 랭킹 훅에 `fresh` 옵션

**Files:**
- Modify: `src/features/ranking/rankingApi.ts`
- Test: `src/features/ranking/rankingApi.test.tsx`

**Interfaces:**
- Produces: `useSchoolRanking(period: RankingPeriod, options?: { fresh?: boolean })`, `usePlayerRanking(scope: PlayerScope, page: number, options?: { fresh?: boolean })`. `fresh`가 참이면 `staleTime: 0`(마운트할 때마다 다시 부르고, 캐시된 값은 불러오는 동안 보인다). **쿼리 키는 그대로**라 랭킹 화면과 캐시를 공유하고, `fresh`가 없을 때의 동작(30초)은 바뀌지 않는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** 같은 `QueryClient`에 해당 키 캐시를 미리 넣고(`client.setQueryData`) 훅을 그리면: `fresh` 없으면 요청 0번·캐시 값, `fresh: true`면 요청 1번이고 응답 뒤 값이 바뀐다(두 훅 모두). 캐시 값은 불러오는 동안 보인다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/ranking/rankingApi.test.tsx` → Expected: `fresh` 테스트 FAIL.
- [ ] **Step 3: 구현한다.** 두 훅에 인자와 `staleTime: options?.fresh ? 0 : STALE_MS`.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/ranking` → Expected: PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 랭킹 훅에 항상 새로 부르는 옵션 (#20)"`

---

### Task 3: 내 카드

**Files:**
- Create: `src/features/match/LobbyMyCard.tsx`
- Modify: `src/features/match/lobby.css`
- Test: `src/features/match/lobbyMyCard.test.tsx`

**Interfaces:**
- Consumes: `usePlayerRanking`·`useSchoolRanking`(Task 2), `useMyRecent`·`summarizeRecent`(Task 1), `useAuth`, `SchoolBadge`, `Button`(`@/shared/ui`).
- Produces: `export function LobbyMyCard(): JSX.Element` — 위 "내 카드" 표대로. 실패 줄의 `다시 시도`는 그 쿼리만 `refetch()`.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`renderRanking`으로 그리고 `api.get`을 경로별로 대체: `/api/rankings/users`, `/api/rankings/universities`, `/api/games/me`).
  - 정상: `내 순위 5위 · MMR 1032`, `최근 3판 2승 1패`(응답 3줄: WIN,WIN,LOSE), 닉네임과 학교 이름(`me.university.name`)이 보인다.
  - 순위 줄: 불러오는 중, 실패(`다시 시도`를 누르면 그 줄만 다시 요청해 값이 나온다 — 전적 줄은 그대로), `rank: null`→`아직 순위가 없어요`, `me: null`도 같다. 전적 줄: 불러오는 중, 실패+재시도, 판 0개→`아직 둔 판이 없어요`, 10판 미만이면 `최근 4판 …`.
  - 학교 순위 응답에 `me`가 없거나 학교 순위가 실패해도 닉네임·순위·전적은 그대로고 학교 이름만 없다.
  - 어디에도 `0위`·`0승 0패`·`null`·`undefined` 글자가 없다.
  - 신선도: 같은 `QueryClient`에 세 쿼리 캐시(`['ranking','players',1,'all',0]`, `['ranking','schools',1,'season']`, `['my-recent',1]`)를 옛 값으로 넣고 그리면 요청이 각 1번 나가고 응답 값으로 바뀐다.
  - 다른 `userId`로 다시 그리면 앞 사람의 값이 보이지 않는다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/match/lobbyMyCard.test.tsx` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.** 위 표대로. 줄마다 `<p>`, 실패 줄의 버튼은 `<Button variant="secondary">`에 `aria-label`. CSS: 토큰만, 카드는 `.ub-lobby__panel`을 따르되 간격은 작게, 좁은 화면에서 `overflow-wrap: anywhere`.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/match` → Expected: PASS(`lobbyCss.test.ts` hex 금지 검사 포함).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 로비 내 카드 (#20)"`

---

### Task 4: 학교 순위 구역

**Files:**
- Create: `src/features/match/LobbySchoolTop.tsx`
- Modify: `src/features/ranking/SchoolRankingTab.tsx`, `src/features/ranking/rankingView.ts`, `src/features/match/lobby.css`
- Test: `src/features/match/lobbySchoolTop.test.tsx`, `src/features/ranking/rankingView.test.ts`

**Interfaces:**
- Consumes: `useSchoolRanking`(Task 2), `formatWinRate`·`gamesToQualify`·`PERIOD_LABEL`, `paths.ranking`, `SchoolBadge`.
- Produces: `export function LobbySchoolTop(): JSX.Element`; 그리고 `rankingView.ts`로 옮긴 `export function mySchoolSummary(me: SchoolEntry | null, minGames: number | null, period: RankingPeriod): string` — `SchoolRankingTab.tsx`의 지금 `summary` 함수와 **같은 규칙·같은 문구**(`me`가 null → `내 학교는 아직 {PERIOD_LABEL[period]} 기록이 없어요`; 순위 없음 → `내 학교 · 순위 없음`/`… · 순위까지 N판 더`; 순위 있음 → `내 학교 · {rank}위 · {wins}승 {losses}패 · {승률}`). `SchoolRankingTab`은 이 함수를 불러 쓴다(동작 변화 없음).

- [ ] **Step 1: 실패하는 테스트를 쓴다.**
  - `rankingView.test.ts`에 `mySchoolSummary` 네 경우(me null, 순위 없음+minGames, 순위 없음+minGames null, 순위 있음)의 정확한 문구.
  - `lobbySchoolTop.test.tsx`: 제목·상위 3곳(응답에 5곳이 있어도 순위 있는 앞 3곳만, 순위 칸·약칭·승률), 내 학교가 상위 3 안이면 그 줄에 `aria-current="true"`와 `내 학교`, 3위 밖이면 목록엔 없고 요약 줄에 순위가 보인다, `rank: null` 학교는 목록에 안 나온다, 순위 있는 학교 0곳이면 `아직 순위에 오른 학교가 없어요`(요약 줄은 남는다), 불러오는 중, 실패+`다시 시도`(재요청 뒤 값), 링크 `전체 보기`의 `href`가 `/ranking`, `0위`·`null`·`undefined` 없음, 신선도(옛 캐시가 있어도 1번 다시 부름).
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/match/lobbySchoolTop.test.tsx src/features/ranking/rankingView.test.ts` → Expected: FAIL.
- [ ] **Step 3: 구현한다.** 먼저 `summary`를 `rankingView.ts`의 `mySchoolSummary`로 옮기고 `SchoolRankingTab`이 쓰게 한다(`npx vitest run src/features/ranking`이 그대로 PASS여야 한다). 그다음 `LobbySchoolTop`을 위 표대로 구현한다.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/match src/features/ranking` → Expected: PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 로비 이번 시즌 학교 순위 (#20)"`

---

### Task 5: 로비 연결과 단독 링크 정리

**Files:**
- Modify: `src/pages/LobbyPage.tsx`, `src/features/match/LobbyHome.tsx`, `src/features/match/lobby.css`
- Test: `src/pages/lobbyPage.test.tsx`, `src/features/match/lobbyHome.test.tsx`

**Interfaces:**
- Consumes: `LobbyMyCard`(Task 3), `LobbySchoolTop`(Task 4).
- Produces: `LobbyPage`가 `phase.kind === 'idle'`(`LobbyHome`을 그리는 분기)일 때만 `LobbyHome` 아래에 두 구역을 그린다(`LobbyMyCard` 먼저, `LobbySchoolTop` 다음; 대기 화면에는 없다). `LobbyHome`의 단독 "랭킹 보기" 링크와 그 import(`paths`·`ButtonLink`가 더 안 쓰이면)를 지운다.

- [ ] **Step 1: 테스트를 맞추고 실패를 쓴다.**
  - `lobbyHome.test.tsx`: `describe('LobbyHome 랭킹 입구')`를 지우고, 대신 "단독 랭킹 링크가 없다"(`queryByRole('link', {name: '랭킹 보기'})`가 `null`) 한 줄 테스트.
  - `lobbyPage.test.tsx`: `mount()`를 `QueryClientProvider`(`createQueryClient()`)와 `AuthContext`(`renderRanking`이 쓰는 것과 같은 값)로 감싼다. `mockServer()`의 `api.get`이 `/api/rankings/universities`, `/api/rankings/users`, `/api/games/me`에 올바른 모양의 응답을 주게 하고 나머지는 지금처럼 둔다.
  - 새 테스트: ① 로비 시작 화면에 내 카드(`내 순위 5위 · MMR 1032`, `최근 …승…패`)와 `이번 시즌 학교 순위` 구역이 보인다. ② 세 요청이 모두 실패해도 `빠른 대전`·`친선전 방 만들기`·`입장` 버튼은 눌린다(`toBeEnabled`)이고 각 구역에 `불러오지 못했어요`가 있다. ③ 한 구역(`/api/games/me`)만 실패하면 나머지 구역은 값이 보인다. ④ 빠른 대전 대기 화면(큐 상태 `WAITING`)에는 두 구역이 없고 요청도 안 나간다. ⑤ `전체 보기` 링크 하나만 `/ranking`을 가리키고 `랭킹 보기` 링크는 없다. ⑥ `/api/rankings/universities`는 **한 번만** 불린다(카드와 순위 구역이 캐시를 공유).
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/pages/lobbyPage.test.tsx src/features/match/lobbyHome.test.tsx` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.** `LobbyPage`의 idle 분기에서 `LobbyHome` 뒤에 두 구역을 묶는 래퍼(새 클래스 `.ub-lobby__extras`: 세로 flex, `gap: var(--space-4)`)로 그린다. `LobbyHome`에서 링크를 지운다.
- [ ] **Step 4: 전체를 확인한다.** Run: `npm run check` → Expected: exit 0.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 로비에 학교 순위·내 전적 요약 연결 (#20)"`

---

### Task 6: 실서버 확인 (코드 변경 없음)

**Files:** 없음(발견한 결함은 테스트부터 써서 고친 뒤 별도 커밋).

결과 화면 때와 같은 방식으로 `main` 백엔드를 **임시 DB**(`TZ=Asia/Seoul`, 로컬 MySQL 3306은 건드리지 않는다)로 띄우고 `preview_start ubnori-frontend`로 브라우저에서 본다. 두 계정이 빠른 대전을 완주한다(방법은 실행자가 정한다). 끝나면 만든 계정·DB·Redis 키(시작 전 목록과 비교)·프로세스(내가 띄운 것만 pid로)·임시 파일을 모두 정리한다.

- [ ] 판이 없는 새 계정: 카드에 `아직 순위가 없어요`·`아직 둔 판이 없어요`, 학교 순위는 `아직 순위에 오른 학교가 없어요`와 내 학교 요약(`… 아직 이번 시즌 기록이 없어요` 또는 `순위 없음 · 순위까지 N판 더`). 어디에도 `0위`·`null`이 없다.
- [ ] 판 하나를 끝낸 직후 결과 카드에서 "로비로"로 돌아오면 방금 판이 반영된 MMR·`최근 N판 W승 L패`가 보인다(로비를 먼저 열어 캐시가 있던 상태에서도).
- [ ] 반영된 판 뒤 학교 순위: 내 학교 줄과 `내 학교` 요약이 `/ranking` 학교 탭과 같은 값이다. `전체 보기`가 `/ranking`으로 간다.
- [ ] 백엔드를 끈 채(또는 요청을 막아) 로비를 열면 각 구역이 `불러오지 못했어요`이고 시작 버튼은 눌린다. 다시 켜고 `다시 시도`를 누르면 값이 나온다.
- [ ] 375px 화면 스크린샷, 콘솔 오류 없음(로그아웃 상태 401 제외).
