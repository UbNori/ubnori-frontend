# 랭킹 화면 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/ranking`에 학교·개인·교내 탭과 학교 탭의 주간·시즌 필터, 내 위치 요약·강조를 만들고 로비에서 들어가게 한다.

**Architecture:** 탭·기간·쪽은 주소 쿼리(`?tab=&period=&page=`)가 단일 출처다. `features/ranking`에 서버 응답을 방어적으로 읽는 `rankingApi`(쿼리 훅, 키에 회원 번호 포함), 주소·표시 형식을 다루는 `rankingView`, 탭 본문 두 개(`SchoolRankingTab`, `PlayerRankingTab`)를 두고 `pages/RankingPage`가 머리·탭 링크·기간 링크를 조립한다.

**Tech Stack:** React 19, react-router 7(`useSearchParams`), TanStack Query, Vitest + Testing Library, 기존 `SchoolBadge`·`JacketHeader`·`Spinner`·`Button`.

**Spec:** `docs/superpowers/specs/2026-12-11-ranking-page-design.md`

## Global Constraints

- 이슈 하나 = 브랜치 하나 = PR 하나. 브랜치 `feat/ranking-page`(이미 만들었고 설계서가 커밋돼 있다). 서버 변경 없음.
- 색·글꼴·간격은 `src/styles/tokens.css` 변수만 쓴다(CSS에 `#RRGGBB` 직접 쓰기 금지, `rankingCss.test.ts`가 막는다).
- 화면 글은 전부 한국어. 본문 폭은 `.ub-page`(넓은 화면 `--container-wide`)·`.ub-page--narrow`(`--container-narrow`) 그대로.
- 서버 응답 값은 믿지 않는다: 타입이 다르면 버리거나 `Error('INVALID_RANKING')`.
- 쪽 번호: 주소는 1부터, 서버 호출은 0부터. 쪽 크기 20.
- 승률: 서버 `winRate`(0~1)에 100을 곱해 소수 한 자리 + `%`.
- 순위 없음(`rank === null`)은 순위 칸 "—"와 글자 "순위 없음". 숫자·`null` 글자가 화면에 나오면 안 된다.
- 실서버 확인에서 만든 계정·DB·Redis 키는 끝나면 모두 지운다. 로컬 MySQL 3306은 건드리지 않는다.
- 커밋 메시지는 한국어, 끝에 `(#23)`. **`Co-Authored-By`·"Generated with" 줄을 붙이지 않는다**(사용자 규칙).

## Review Focus

- `rank: null`(순위 없음) 학교가 "1위"·"0위"·"null"로 보이거나 자격 있는 줄보다 위에 온다 → Task 3 테스트.
- 승률 `1`이 "1%"나 "100%"(소수점 없음)로 보이거나 0.4가 "0.4%"로 보인다 → Task 2·3 테스트.
- `?tab=x&period=year&page=-3&page=abc` 같은 이상한 주소가 오류·빈 화면을 만든다 → Task 2 테스트.
- `page=999`처럼 범위를 넘은 쪽이 빈 화면이 된다 → Task 4 테스트.
- 같은 탭에서 계정을 바꿨을 때 앞 사람의 `me`·강조가 잠깐이라도 보인다 → Task 1 테스트.
- 쪽·기간을 바꾸는 동안 목록이 비었다 다시 채워진다(번쩍임) → Task 1·4 테스트.
- 닉네임이 같은 다른 사람이 아니라 "내 줄"만 강조된다(서버 닉네임 유일) → Task 4 테스트.

---

### Task 1: 랭킹 API 읽기와 쿼리 훅

**Files:**
- Create: `src/features/ranking/rankingApi.ts`
- Test: `src/features/ranking/rankingApi.test.tsx`

**Interfaces:**
- Consumes: `api.get<T>(url, { signal, query })`(`@/shared/api`), `isApiError`·`shouldRetry`(`@/shared/api/queryClient`), `useAuth()`(`@/features/auth/authContext`, `auth?.userId`), `SchoolLook`(`@/features/university/api`).
- Produces (다음 작업이 쓴다):
  ```ts
  export type RankingPeriod = 'season' | 'week';
  export type PlayerScope = 'all' | 'school';
  export type RankedSchool = SchoolLook & { id: number };
  export interface SchoolEntry { rank: number | null; university: RankedSchool; wins: number; losses: number; games: number; winRate: number }
  export interface SchoolRanking { start: string | null; end: string | null; minGames: number | null; entries: SchoolEntry[]; me: SchoolEntry | null }
  export interface PlayerEntry { rank: number; nickname: string; university: SchoolLook | null; mmr: number; games: number }
  export interface PlayerMe { rank: number | null; mmr: number; games: number }
  export interface PlayerRanking { items: PlayerEntry[]; page: number; totalPages: number; totalElements: number; me: PlayerMe | null }
  export async function getSchoolRanking(period: RankingPeriod, signal?: AbortSignal): Promise<SchoolRanking>
  export async function getPlayerRanking(scope: PlayerScope, page: number /* 0부터 */, signal?: AbortSignal): Promise<PlayerRanking>
  export const PLAYER_PAGE_SIZE = 20;
  export function useSchoolRanking(period: RankingPeriod): UseQueryResult<SchoolRanking>
  export function usePlayerRanking(scope: PlayerScope, page: number /* 0부터 */): UseQueryResult<PlayerRanking>
  ```

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`rankingApi.test.tsx`, `recordApi.test.tsx`의 `QueryClientProvider`+`renderHook` 방식을 따른다. `api.get`은 `vi.spyOn`으로 막는다.)
  - `getSchoolRanking('week')` → `api.get`이 `('/api/rankings/universities', { signal, query: { period: 'week' } })`로 불리고, 정상 응답(`period{start,end,minGames:20}`, `ranking` 3개 중 하나는 `rank: null`, `me`)이 `SchoolRanking`으로 정리된다: `entries[2].rank === null`, `entries[0].university.id`가 숫자, `minGames === 20`.
  - 학교 항목의 `university`에 `id`·`name`·`shortName`이 없으면 그 항목은 버린다(나머지는 남는다). `ranking`이 배열이 아니면 `Error('INVALID_RANKING')`가 던져진다. `me: null`이면 `me === null`. `period`가 없으면 `start/end/minGames`가 모두 null.
  - `getPlayerRanking('school', 2)` → `query: { scope: 'school', page: 2, size: 20 }`. 정상 응답(`ranking: {items, page, size, totalElements, totalPages}`, `me: {rank:null, mmr:1000, games:0}`)이 정리되고, `items[i].university`가 없으면 null, `nickname`이 문자열 아닌 항목은 버린다. `ranking.items`가 배열이 아니면 `INVALID_RANKING`.
  - 훅: `useSchoolRanking`을 회원 1로 그린 뒤 `AuthContext` 값을 회원 2로 바꿔 다시 그리면 `api.get`이 다시 불리고, 새 응답이 오는 동안 `data`는 `undefined`다(회원 1의 `me`가 나오지 않는다 — RED 확인 대상). 같은 회원이 `period`를 `season`→`week`로 바꾸면 새 응답이 오기 전까지 `data`가 이전 값이다(`isPlaceholderData === true`).
  - 오류: `api.get`이 `ApiError(500)`로 거절하면 훅이 `isError`가 된다(재시도 횟수·지연은 `createQueryClient`의 기본을 쓰고, 테스트는 `INVALID_RANKING`만 재시도 없이 바로 `isError`가 됨을 확인한다).

- [ ] **Step 2: 실패를 확인한다**
  Run: `npx vitest run src/features/ranking/rankingApi.test.tsx`
  Expected: FAIL (`rankingApi` 모듈이 없다).

- [ ] **Step 3: `rankingApi.ts`를 구현한다** — 위 Interfaces의 시그니처 그대로. `recordApi.ts`처럼 `asObject`로 읽고, 학교는 `id`(숫자)·`name`·`shortName`(문자열)이 있어야 `RankedSchool`, `primaryColor`·`symbolUrl`은 문자열이 아니면 각각 `'#14213D'`·`null`. 쿼리 키는 `['ranking', 'schools', userId, period]`와 `['ranking', 'players', userId, scope, page]`(`userId = useAuth().auth?.userId ?? null`). `staleTime: 30_000`, `retry`는 `INVALID_RANKING`이면 거짓, 아니면 `shouldRetry`. `placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === userId ? previous : undefined` — 같은 회원일 때만 이전 목록을 남긴다.

- [ ] **Step 4: 통과를 확인한다**
  Run: `npx vitest run src/features/ranking/rankingApi.test.tsx`
  Expected: PASS

- [ ] **Step 5: 커밋**
  ```bash
  git add src/features/ranking/rankingApi.ts src/features/ranking/rankingApi.test.tsx
  git commit -m "feat: 랭킹 API 읽기와 쿼리 훅 (#23)"
  ```

---

### Task 2: 주소 읽기·만들기와 표시 형식

**Files:**
- Create: `src/features/ranking/rankingView.ts`
- Test: `src/features/ranking/rankingView.test.ts`

**Interfaces:**
- Consumes: `paths.ranking`(`@/app/paths`), `RankingPeriod`(Task 1).
- Produces:
  ```ts
  export type RankingTab = 'schools' | 'players' | 'mates';
  export interface RankingParams { tab: RankingTab; period: RankingPeriod; page: number /* 1부터 */ }
  export function parseRankingParams(search: URLSearchParams): RankingParams
  export function rankingHref(next: { tab?: RankingTab; period?: RankingPeriod; page?: number }): string
  export function formatWinRate(rate: number): string
  export function formatPeriodRange(startIso: string, endIso: string): string
  export function gamesToQualify(games: number, minGames: number): number
  export const PERIOD_LABEL: Record<RankingPeriod, string>  // season: '이번 시즌', week: '이번 주'
  ```

- [ ] **Step 1: 실패하는 테스트를 쓴다**
  - `parseRankingParams`: 빈 값 → `{ tab:'schools', period:'season', page:1 }`. `tab=players&page=3` → `players`, 3. `tab=mates`·`period=week` 정상. 이상한 값은 모두 기본값으로: `tab=x`, `tab=SCHOOLS`, `period=year`, `period=`, `page=-3`, `page=0`, `page=abc`, `page=2.5`, `page=1e9`·`page=100001`(→ 1; 서버 상한 100000쪽을 넘으면 기본값), `page=3&page=4`(첫 값 3).
  - `rankingHref`: `{}` → `/ranking`; `{tab:'schools', period:'season'}` → `/ranking`; `{tab:'schools', period:'week'}` → `/ranking?period=week`; `{tab:'players'}` → `/ranking?tab=players`; `{tab:'mates', page:3}` → `/ranking?tab=mates&page=3`; `{tab:'players', page:1}` → `/ranking?tab=players`; `{tab:'players', period:'week'}`에서 `period`는 무시(`/ranking?tab=players`); `{tab:'schools', page:3}`에서 `page`는 무시.
  - `formatWinRate`: `0.7692 → '76.9%'`, `1 → '100.0%'`, `0 → '0.0%'`, `0.4 → '40.0%'`, `0.285 → '28.5%'`.
  - `formatPeriodRange('2026-12-06T15:00:00Z','2026-12-13T15:00:00Z')` → `'12월 7일 ~ 12월 13일'`(끝은 포함하지 않으므로 하루 전 서울 날짜). 시즌: `('2026-09-30T15:00:00Z','2026-12-31T15:00:00Z')` → `'10월 1일 ~ 12월 31일'`.
  - `gamesToQualify(5, 20) === 15`, `(20, 20) === 0`, `(30, 20) === 0`.

- [ ] **Step 2: 실패를 확인한다**
  Run: `npx vitest run src/features/ranking/rankingView.test.ts`
  Expected: FAIL (모듈이 없다).

- [ ] **Step 3: `rankingView.ts`를 구현한다** — 위 시그니처 그대로. 기본값이면 쿼리를 생략한다. `formatPeriodRange`는 `Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', timeZone: 'Asia/Seoul' })`에 `end − 1ms`를 넣는다(`0.285*100`의 부동소수 오차는 `toFixed(1)`이 흡수한다).

- [ ] **Step 4: 통과를 확인한다**
  Run: `npx vitest run src/features/ranking/rankingView.test.ts`
  Expected: PASS

- [ ] **Step 5: 커밋**
  ```bash
  git add src/features/ranking/rankingView.ts src/features/ranking/rankingView.test.ts
  git commit -m "feat: 랭킹 주소 읽기·만들기와 표시 형식 (#23)"
  ```

---

### Task 3: 학교 탭

**Files:**
- Create: `src/features/ranking/SchoolRankingTab.tsx`, `src/features/ranking/ranking.css`, `src/features/ranking/rankingCss.test.ts`
- Test: `src/features/ranking/schoolRankingTab.test.tsx`

**Interfaces:**
- Consumes: `useSchoolRanking`·`SchoolEntry`·`RankingPeriod`(Task 1), `formatWinRate`·`formatPeriodRange`·`gamesToQualify`·`PERIOD_LABEL`(Task 2), `SchoolBadge`(`@/features/university/SchoolBadge`), `Spinner`·`Button`(`@/shared/ui`), `errorMessage`(`@/shared/api`).
- Produces: `export function SchoolRankingTab({ period }: { period: RankingPeriod })` — 요약·기간·안내·목록·로딩/오류/빈 상태를 모두 그린다. CSS 클래스는 `ub-ranking__*` 접두(Task 4가 같은 `ranking.css`에 이어 쓴다).

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`useSchoolRanking`의 `api.get`을 `vi.spyOn`으로 막고 `QueryClientProvider`+`AuthContext`(회원 1)로 그린다.)
  - 정상: 학교 3곳(1위 가천대 40승12패 `0.7692`, 2위 가야대 20승30패 `0.4`, `rank:null` 가나대 1승0패 `1` 19판 모자람 — `minGames: 20`, `games` 1). 순서대로 보이고, 승률은 `76.9%`·`40.0%`·`100.0%`, 가나대는 순위 칸 "—"와 "순위 없음"·"19판 더"가 있고 "1위"·"null"·"0위" 글자는 어디에도 없다(`queryByText(/null|0위/)`). 가나대 줄이 가야대 줄보다 DOM에서 뒤에 있다.
  - 요약: `me`가 가야대(2위)면 "내 학교 · 2위 · 20승 30패 · 40.0%". `me.rank === null`이면 "순위 없음 · 순위까지 N판 더". `me === null`이면 "내 학교는 아직 이번 시즌 기록이 없어요"(`period='week'`이면 "이번 주").
  - 강조: 가야대 줄에만 "내 학교" 글자와 `aria-current="true"`가 있다. 학교 이름이 같은 다른 줄에는 없다(`university.id`로 비교).
  - 안내: "승률 순이에요. 20판 이상 반영된 학교만 순위가 붙어요." (`minGames`가 숫자일 때). `minGames === null`이면 "20" 없이 "순위 자격을 채운 학교만 순위가 붙어요."
  - 기간: `start/end`가 있으면 `formatPeriodRange` 결과가 보인다.
  - 동점 순위는 서버 값 그대로: 두 줄이 모두 `rank: 2`면 둘 다 "2".
  - 상태: 로딩 중 `Spinner`(role status). 빈 목록이면 "아직 이번 시즌 기록이 없어요". `api.get` 거절이면 `role="alert"`에 오류 문장과 "다시 시도" 버튼이 있고, 누르면 `api.get`이 다시 불린다.
  - `rankingCss.test.ts`: `ranking.css`에 `#RRGGBB`가 없다(`lobbyCss.test.ts`와 같은 방식).

- [ ] **Step 2: 실패를 확인한다**
  Run: `npx vitest run src/features/ranking/schoolRankingTab.test.tsx src/features/ranking/rankingCss.test.ts`
  Expected: FAIL (모듈이 없다).

- [ ] **Step 3: `SchoolRankingTab.tsx`와 `ranking.css`를 구현한다** — 목록은 `<ol>`, 줄은 `<li>`(순위·`SchoolBadge`(labelled 아님, 학교 약칭이 글자로 옆에 있다)·약칭(`name`은 보조 글자)·승 패·승률). 서버가 이미 정렬해 주므로 클라이언트는 다시 정렬하지 않는다. 내 학교 줄: `aria-current="true"` + "내 학교" 글자 + 테두리 강조(색에만 기대지 않는다). 요약은 목록 위 `<section aria-label="내 학교 위치">`. 스타일은 `lobby.css`처럼 토큰만.

- [ ] **Step 4: 통과를 확인한다**
  Run: `npx vitest run src/features/ranking/schoolRankingTab.test.tsx src/features/ranking/rankingCss.test.ts`
  Expected: PASS

- [ ] **Step 5: 커밋**
  ```bash
  git add src/features/ranking
  git commit -m "feat: 랭킹 학교 탭 (#23)"
  ```

---

### Task 4: 개인·교내 탭과 쪽 넘김

**Files:**
- Create: `src/features/ranking/PlayerRankingTab.tsx`
- Modify: `src/features/ranking/ranking.css`
- Test: `src/features/ranking/playerRankingTab.test.tsx`

**Interfaces:**
- Consumes: `usePlayerRanking`·`PlayerScope`·`PlayerEntry`(Task 1), `rankingHref`(Task 2, 이전/다음 링크), `useAuth`(`auth?.nickname`), `SchoolBadge`, `Spinner`, `Button`, `ButtonLink`.
- Produces: `export function PlayerRankingTab({ scope, page }: { scope: PlayerScope; page: number /* 1부터 */ })`. 이전/다음은 `rankingHref({ tab: scope === 'all' ? 'players' : 'mates', page })` 링크다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**
  - 정상(`scope='all'`, `page=1`): `api.get`이 `query: { scope:'all', page: 0, size: 20 }`로 불리고(**0부터**), `page=3`이면 `page: 2`. 항목(순위·닉네임·학교 심볼·MMR·판 수)이 순서대로 보이고, 학교 없는 항목(`university: null`)은 심볼 없이 닉네임만 나와도 깨지지 않는다.
  - 요약: `me.rank=12` → "내 순위 12위 · MMR 1087 · 반영 6판". `me.rank === null` → "아직 순위가 없어요. 빠른 대전을 한 판 끝내면 올라요"(`scope='school'`에서 `me === null`이면 "학교 정보가 없어요").
  - 강조: 로그인 닉네임(`윷꾼`)과 같은 줄에만 "나" 글자와 `aria-current="true"`. 닉네임이 비슷한 다른 줄(`윷꾼2`)에는 없다.
  - 안내: 목록 위에 "현재 MMR 순이에요".
  - 쪽 넘김: `totalPages=3`, `page=2`이면 "2 / 3 쪽", "이전"(href `/ranking?tab=players`), "다음"(href `/ranking?tab=players&page=3`). 첫 쪽에서는 "이전"이 없고(또는 비활성) 마지막 쪽에서는 "다음"이 없다. `scope='school'`이면 링크가 `tab=mates`.
  - 범위 밖: `page=999`에서 서버가 빈 `items`·`totalPages=3`을 주면 "이 쪽에는 아무도 없어요"와 첫 쪽 링크(`/ranking?tab=players`)가 보인다. 서버 `items`가 비고 `totalElements=0`이면 "아직 순위에 오른 사람이 없어요".
  - 번쩍임: 1쪽을 그린 뒤 2쪽으로 `rerender`하면 2쪽 응답이 오기 전까지 1쪽 목록이 그대로 있고(`aria-busy="true"`), 응답이 오면 바뀐다.
  - 상태: 로딩 `Spinner`, 거절 시 `role="alert"` + "다시 시도".
  - 포커스: 쪽이 바뀌면(`rerender`) 목록 머리 `<h2 tabIndex={-1}>`로 포커스가 간다. 처음 그릴 때는 가지 않는다.

- [ ] **Step 2: 실패를 확인한다**
  Run: `npx vitest run src/features/ranking/playerRankingTab.test.tsx`
  Expected: FAIL

- [ ] **Step 3: `PlayerRankingTab.tsx`를 구현한다** — 학교 탭과 같은 줄·요약 틀, 쪽 넘김은 `<nav aria-label="쪽 이동">` 안의 링크 둘과 "N / 전체 쪽" 글자. 쪽이 바뀔 때 포커스는 `useEffect`로(첫 렌더 제외) 머리에 준다.

- [ ] **Step 4: 통과를 확인한다**
  Run: `npx vitest run src/features/ranking`
  Expected: PASS

- [ ] **Step 5: 커밋**
  ```bash
  git add src/features/ranking
  git commit -m "feat: 랭킹 개인·교내 탭과 쪽 넘김 (#23)"
  ```

---

### Task 5: 랭킹 화면 조립과 로비 입구

**Files:**
- Modify: `src/pages/RankingPage.tsx`, `src/features/match/LobbyHome.tsx`, `src/features/match/lobbyHome.test.tsx`, `src/app/router.test.tsx`(필요하면)
- Test: `src/pages/rankingPage.test.tsx`

**Interfaces:**
- Consumes: `parseRankingParams`·`rankingHref`·`PERIOD_LABEL`(Task 2), `SchoolRankingTab`(Task 3), `PlayerRankingTab`(Task 4), `JacketHeader`(`@/shared/ui`, `title="랭킹"`), `ButtonLink`, `paths.ranking`.
- Produces: `RankingPage`(라우트가 이미 연결됨). 탭 링크 셋("학교"·"개인"·"교내")과 기간 링크 둘("이번 시즌"·"이번 주", 학교 탭에서만)은 `<nav>` 안의 `Link`이고 현재 것이 `aria-current="page"`. 로비 홈에 "랭킹 보기" `ButtonLink`(진행 중인 판이 있으면 숨김).

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`MemoryRouter` + `QueryClientProvider` + `AuthContext`. `api.get`은 URL로 분기해 막는다.)
  - `/ranking`: h1 "랭킹", 탭 셋이 보이고 "학교"가 `aria-current="page"`, 기간 링크 둘이 보이며 "이번 시즌"이 현재. `api.get`은 `period: 'season'`으로 불린다.
  - "이번 주" 링크의 href는 `/ranking?period=week`이고, 눌러 이동하면 `period: 'week'`으로 다시 불리고 "이번 주"가 현재.
  - `/ranking?tab=players`: 개인 탭이 현재이고 기간 링크가 **없다**, `scope: 'all'`로 불린다. `/ranking?tab=mates&page=2`: 교내 탭, `scope: 'school'`, `page: 1`로 불린다. 탭 링크의 href는 `/ranking`, `/ranking?tab=players`, `/ranking?tab=mates`(이전 탭의 `period`·`page`가 새지 않는다).
  - 이상한 주소 `/ranking?tab=x&period=year&page=-3`은 학교 탭·시즌으로 그려진다(오류 화면 아님).
  - 문서 제목 `랭킹 · 윱놀이`.
  - 로비: `LobbyHome`에서 "랭킹 보기" 링크의 href가 `/ranking`. `lobby.ongoing`이 있으면 링크가 없다. (기존 `lobbyHome.test.tsx`는 라우터 없이 그리므로 `MemoryRouter`로 감싸도록 고친다.)
  - `router.test.tsx`의 `[paths.ranking, admin, '랭킹']` 항목은 계속 통과해야 한다(`api.get`이 `[]`를 줘서 오류 화면이어도 h1은 나온다).

- [ ] **Step 2: 실패를 확인한다**
  Run: `npx vitest run src/pages/rankingPage.test.tsx src/features/match/lobbyHome.test.tsx`
  Expected: FAIL

- [ ] **Step 3: `RankingPage.tsx`를 구현한다** — `useSearchParams`로 `parseRankingParams`를 읽고, 탭 본문은 `tab`에 따라 `SchoolRankingTab`(period) 또는 `PlayerRankingTab`(scope, page). 탭·기간은 `Link`(`rankingHref`), 현재 것은 `aria-current="page"`. `LobbyHome.tsx`의 "어떻게 시작할까요?" 패널 아래에 `ButtonLink variant="secondary" to={paths.ranking}` "랭킹 보기"를 `lobby.ongoing === null`일 때만 넣는다.

- [ ] **Step 4: 통과를 확인한다**
  Run: `npx vitest run src/pages src/features/match src/app src/features/ranking`
  Expected: PASS

- [ ] **Step 5: 커밋**
  ```bash
  git add src/pages/RankingPage.tsx src/pages/rankingPage.test.tsx src/features/match src/app/router.test.tsx
  git commit -m "feat: 랭킹 화면 조립과 로비 입구 (#23)"
  ```

---

### Task 6: 전체 확인과 실서버 점검

**Files:** 코드 변경 없음(점검 중 발견한 문제는 테스트부터 써서 고친다).

- [ ] **Step 1: 전체 점검**
  Run: `npm run format && npm run check`
  Expected: format·lint·typecheck·테스트·build 모두 통과(`npm run format`이 파일을 바꾸면 커밋에 포함).

- [ ] **Step 2: 뮤테이션 확인** — 아래를 하나씩 일부러 깨고 어느 테스트가 실패하는지 확인한 뒤 되돌린다. 살아남는 것이 있으면 그 줄을 지키는 테스트를 추가한다.
  `formatWinRate`의 `* 100` 제거 / `SchoolRankingTab`의 `rank === null` 분기 제거 / 학교 강조를 `university.id` 대신 `name` 비교로 / `PlayerRankingTab`의 `page - 1`을 `page`로 / `usePlayerRanking`의 `placeholderData`를 항상 `previous`로 / `parseRankingParams`의 `page` 하한 검사 제거.

- [ ] **Step 3: 실서버 확인** — 백엔드를 이번 PR #92 머지본(main)으로 임시 DB(`ubnori_rk`)에 띄우고(docker compose, MySQL 3307, `TZ=UTC`로 실행 — 백엔드 `README`·이전 확인과 같은 방식), 프런트 개발 서버(`preview_start`)로 본다. 학교 3곳과 ACTIVE 계정 3개를 SQL로 만들고 `university_score`·`game`·`game_player`·`users.mmr`를 SQL로 채워 다음을 브라우저로 확인: 학교 탭 시즌·주 전환(주소·표시), 자격 미달 학교 "순위 없음", 내 학교 강조·요약, 개인 탭 쪽 넘김과 내 줄 강조, 교내 탭, 범위 밖 쪽, 로비의 "랭킹 보기", 계정을 바꿔 로그인했을 때 앞 사람의 요약이 안 보임, 좁은 화면(모바일 375px). 끝나면 만든 계정·DB·Redis 키를 지우고 띄운 서버만 pid로 멈춘다.

- [ ] **Step 4: 커밋(점검 중 고친 것이 있을 때만)**
  ```bash
  git add -A && git commit -m "fix: 랭킹 화면 점검에서 찾은 문제 (#23)"
  ```
