# 결과 화면 학교 점수 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 결과 카드에 "이 판이 우리 학교 기록에 반영됐는지"와 "지금 우리 학교의 이번 시즌 위치"를 보인다.

**Architecture:** `getGameRecord`가 내 `schoolCounted`를 읽고, 새 훅 `useSchoolStanding`이 반영된 판일 때만 `GET /api/rankings/universities?period=season`을 결과 화면 전용 쿼리로 불러 내 학교 줄(`me`)을 돌려준다. `GamePage` → `GameView` → `ResultPanel`로 `schoolStanding` prop을 내려 패널은 순수하게 둔다. 서버 변경 없음.

**Tech Stack:** React 19, react-router 7, TanStack Query, Vitest + Testing Library, `src/styles/tokens.css` 토큰.

**Spec:** `docs/superpowers/specs/2026-12-11-result-school-score-design.md`

## Global Constraints

- 한국어 화면 문구. 아래 표의 문구를 **글자 그대로** 쓴다(테스트가 그 문구로 찾는다).
- CSS는 `var(--…)` 토큰만(hex 금지), 새 클래스는 `.ub-result__school*`로 `src/features/game/play/play.css`에.
- 이 블록은 **`<output>`을 쓰지 않는다**: 기존 테스트가 `getByRole('status')`로 MMR 줄을 하나만 찾는다.
- 학교 점수 변동·순위 전후 비교는 하지 않는다. 시즌만(주간 없음).
- 보조 정보 실패가 승패·MMR 화면을 흔들지 않는다.
- 커밋 메시지는 한국어, 끝에 `(#22)`. **`Co-Authored-By`·"Generated with" 줄은 쓰지 않는다**(사용자 규칙).
- 검증 명령: `npx vitest run <파일>`, 전체는 `npm run check`.

## 문구 표 (ResultPanel의 "학교 점수" 블록, `<section aria-label="학교 점수">`)

| 조건 (위에서부터 먼저 맞는 것) | 보이는 것 |
|---|---|
| 기록이 `ready`가 아님, 또는 `myDelta === null`/`undefined`(점수에 안 넣은 판·내 자리 모름) | 블록 자체를 그리지 않는다 |
| `schoolCounted === false` | `반영 한도를 넘어 학교 기록에는 안 들어갔어요` |
| `schoolCounted === true`, 내가 이김(`won`) | `이긴 판이 우리 학교 기록에 쌓였어요` |
| `schoolCounted === true`, 그 밖(짐·내 자리 모름) | `이 판이 우리 학교 기록에 들어갔어요` |

반영 줄 아래, `schoolCounted === true`일 때만 위치 줄과 링크:

| `schoolStanding` | 보이는 것 |
|---|---|
| `loading` | `학교 순위를 불러오는 중이에요` |
| `ready`, `standing.rank`가 숫자 | `{shortName} · 이번 시즌 {rank}위 · 승률 {formatWinRate(winRate)}` (예: `가야 · 이번 시즌 3위 · 승률 60.0%`) + 링크 `랭킹 보기`(→ `paths.ranking`) |
| `ready`, `rank === null`, `minGames` 있음 | `{shortName} · 이번 시즌 순위 없음 · 순위까지 {gamesToQualify(games, minGames)}판 더` + 링크 |
| `ready`, `rank === null`, `minGames === null` | `{shortName} · 이번 시즌 순위 없음` + 링크 |
| `idle`·`unavailable`, 또는 `ready`인데 `standing === null` | 위치 줄·링크 없음(반영 줄만) |

## Review Focus

1. 반영 안 된 판(한도 초과)이 "쌓였어요"로 보인다 → Task 3 테스트가 `schoolCounted:false`에서 쌓였다는 문구가 없음을 단언한다.
2. 점수에 안 넣은 판(MMR 없음, 친선전 등)에 학교 문구가 겹쳐 나온다 → Task 3(`mmrDelta: null`이면 블록 없음), Task 4(그때 순위 요청도 안 나감).
3. 랭킹 화면에서 막 본 옛 순위가 방금 판이 빠진 채 보인다 → Task 2가 캐시를 `['game-school-standing', userId, gameId]`로 분리하고, 같은 `QueryClient`에 랭킹 화면 캐시가 있어도 새로 부름을 테스트한다.
4. 순위 없는 학교가 "0위"·"null"로 보인다 → Task 3 단언.
5. 순위를 못 불러올 때 승패·MMR 화면이 흔들린다 → Task 4(`/api/rankings/universities`가 실패해도 `MMR +12`와 반영 줄이 남음).
6. 다른 계정으로 바꿔 같은 판 주소를 열면 앞 사람 학교가 보인다 → Task 2(키에 회원 번호).

---

### Task 1: 기록에서 `schoolCounted` 읽기

**Files:**
- Modify: `src/features/game/record/recordApi.ts`
- Test: `src/features/game/record/recordApi.test.tsx`
- Modify(타입 맞춤): `src/features/game/play/resultPanel.test.tsx`의 `record()` fixture

**Interfaces:**
- Produces: `RecordPlayer.schoolCounted: boolean`(필수, boolean이 아니면 `false`), `mySchoolCounted(record: GameRecord): boolean | undefined`(내 자리 선수의 값, 내 자리가 없으면 undefined — `myDelta`와 같은 방식).

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`recordApi.test.tsx`)
  - `getGameRecord`: 응답 `players[0].schoolCounted: true`, `players[1].schoolCounted: false`가 그대로 읽힌다. 필드가 없거나 `'true'`(문자열)면 `false`.
  - `describe('mySchoolCounted')`: 내 자리 선수의 값을 돌려주고, `mySeat`이 없는 자리면 `undefined`.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/record/recordApi.test.tsx` → Expected: 새 테스트가 FAIL(필드/함수 없음).
- [ ] **Step 3: 구현한다.** `RecordPlayer`에 필드를 더하고 `toPlayer`에서 `raw.schoolCounted === true`로 읽는다. `mySchoolCounted`를 `myDelta` 아래에 둔다.
- [ ] **Step 4: 타입 오류를 맞춘다.** Run: `npx tsc -b` → `resultPanel.test.tsx`의 `record()` fixture 두 선수에 `schoolCounted: true`를 더해 오류를 없앤다.
- [ ] **Step 5: 통과를 확인한다.** Run: `npx vitest run src/features/game` → Expected: 전부 PASS.
- [ ] **Step 6: 커밋한다.** `git add src && git commit -m "feat: 끝난 판 기록에서 학교 반영 여부 읽기 (#22)"`

---

### Task 2: `useSchoolStanding` 훅

**Files:**
- Create: `src/features/game/record/schoolStanding.ts`
- Test: `src/features/game/record/schoolStanding.test.tsx`

**Interfaces:**
- Consumes: `RecordState`·`mySchoolCounted`·`myDelta`(`./recordApi`), `getSchoolRanking`·`SchoolEntry`(`@/features/ranking/rankingApi`; `getSchoolRanking(period, signal): Promise<SchoolRanking>`는 `{minGames, me, …}`를 준다), `useAuth`(`@/features/auth/authContext`).
- Produces:
  ```ts
  export interface SchoolStanding {
    status: 'idle' | 'loading' | 'ready' | 'unavailable';
    standing: SchoolEntry | null; // 내 학교 줄. 서버가 `me`를 안 주면 null
    minGames: number | null;
  }
  export function useSchoolStanding(gameId: string, record: RecordState): SchoolStanding
  ```
  요청은 `record.status === 'ready'`이고 `myDelta(record.record)`가 숫자이고 `mySchoolCounted(record.record) === true`일 때만 나간다(`enabled`). 쿼리 키 `['game-school-standing', userId, gameId]`(`userId = useAuth().auth?.userId ?? null`), `queryFn`은 `getSchoolRanking('season', signal)`, `staleTime: Infinity`, 재시도는 `shouldRetry`(랭킹 훅과 같은 규칙: `Error('INVALID_RANKING')`는 재시도 없음). 꺼져 있으면 `idle`, 데이터가 있으면 `ready`, 오류면 `unavailable`, 그 밖엔 `loading`.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `renderRanking`(`@/features/ranking/testing`)으로 `renderHook` 대신 작은 컴포넌트를 그려 상태를 읽고, `api.get`을 `vi.spyOn`으로 대체한다(`recordApi.test.tsx`의 `useGameRecord` 테스트와 같은 방식).
  - 반영된 판(`ready` 기록, 내 `mmrDelta: 12`, `schoolCounted: true`): `loading` → 응답 `{period:{kind:'SEASON',start,end,minGames:50},ranking:[],me:<내 학교 줄>}` 뒤 `ready`이고 `standing`·`minGames: 50`이 맞다. 요청 한 번, `query: { period: 'season' }`.
  - 요청이 **나가지 않는** 경우 각각 `idle`: 기록 `loading`/`unavailable`, `mmrDelta: null`, `schoolCounted: false`.
  - 응답에 `me`가 없으면 `ready`·`standing: null`.
  - 오류(400대)면 `unavailable`.
  - 캐시 분리: 같은 `QueryClient`에 `['ranking','schools',1,'season']`을 30초 안 값으로 미리 넣어도(`client.setQueryData`) 훅은 요청을 한 번 보내고 **미리 넣은 값을 쓰지 않는다**.
  - 다른 회원(`userId`)·다른 `gameId`면 서로의 결과가 보이지 않는다(재렌더로 확인).
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/record/schoolStanding.test.tsx` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.** 위 인터페이스 그대로. `useQuery`의 `enabled`에 위 세 조건을 넣고, 나머지는 `useGameRecord`와 같은 모양.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/game/record` → Expected: PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 결과 화면용 학교 시즌 위치 조회 (#22)"`

---

### Task 3: ResultPanel 블록과 스타일

**Files:**
- Modify: `src/features/game/play/ResultPanel.tsx`, `src/features/game/play/play.css`
- Test: `src/features/game/play/resultPanel.test.tsx`

**Interfaces:**
- Consumes: `SchoolStanding`(Task 2), `mySchoolCounted`·`myDelta`(Task 1), `formatWinRate`·`gamesToQualify`(`@/features/ranking/rankingView`), `paths.ranking`(`@/app/paths`), 기존 `won`.
- Produces: `ResultPanel`에 필수 prop `schoolStanding: SchoolStanding`(`ResultPanelProps`). 위 "문구 표"대로 렌더. 위치 줄 링크는 `react-router`의 `Link`(텍스트 `랭킹 보기`).

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`resultPanel.test.tsx`의 `panel()` 도우미가 `schoolStanding`을 받도록 확장하고 기본값은 `{status:'idle', standing:null, minGames:null}`). 새 `describe('ResultPanel: 학교 점수')`:
  - 표의 모든 줄을 하나씩: 이김+반영(`이긴 판이 우리 학교 기록에 쌓였어요`), 짐+반영(`이 판이 우리 학교 기록에 들어갔어요`), 한도 초과(`반영 한도를 넘어 학교 기록에는 안 들어갔어요`, **그리고** `쌓였어요`·`들어갔어요` 문구가 없음), `mmrDelta: null`이면 `screen.queryByLabelText('학교 점수')`가 `null`, 기록 `idle`/`loading`/`unavailable`·내 자리 없음(`mySeat: 5`)도 블록 없음.
  - 위치: `loading` → `학교 순위를 불러오는 중이에요`; `ready` 3위 → `가야 · 이번 시즌 3위 · 승률 60.0%`와 `랭킹 보기` 링크(`href`가 `/ranking`); 순위 없음+`minGames: 50`, `games: 1` → `가야 · 이번 시즌 순위 없음 · 순위까지 49판 더`; 순위 없음+`minGames: null` → `가야 · 이번 시즌 순위 없음`; 둘 다 `0위`·`null`·`undefined` 글자가 없음; `unavailable`/`idle`/`standing:null` → 반영 줄만 있고 `랭킹 보기` 링크 없음; `schoolCounted:false`이면 `ready` 위치가 주어져도 위치 줄·링크를 그리지 않는다.
  - 기존 테스트가 여전히 `getByRole('status')`로 MMR 줄 하나만 찾는다(수정 없이 통과).
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/resultPanel.test.tsx` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.** MMR `<output>` 바로 아래에 `<section className="ub-result__school" aria-label="학교 점수">`; 줄은 `<p>`, 링크는 `Link`. 블록을 그리지 않는 조건은 표 첫 줄. CSS: 토큰만, 줄 간격·글자는 `.ub-result__reason`을 따르고 링크는 밑줄 텍스트 링크. 375px에서 줄바꿈되어도 깨지지 않게 `overflow-wrap: anywhere`.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/game/play` → Expected: PASS(`playCss.test.ts`의 hex 금지 검사 포함).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 결과 카드에 학교 점수 반영과 시즌 위치 표시 (#22)"`

---

### Task 4: GamePage 연결

**Files:**
- Modify: `src/features/game/play/GameView.tsx`, `src/pages/GamePage.tsx`
- Test: `src/pages/gamePage.test.tsx`, `src/features/game/play/gameView.test.tsx`(필수 prop 추가에 따른 fixture 맞춤)

**Interfaces:**
- Consumes: `useSchoolStanding(gameId, record)`(Task 2), `ResultPanel`의 `schoolStanding`(Task 3).
- Produces: `GameViewProps.schoolStanding: SchoolStanding`(필수)을 `ResultPanel`에 그대로 넘긴다. `GamePage`가 `useSchoolStanding(gameId, record)`를 부른다.

- [ ] **Step 1: 테스트를 맞추고 실패를 쓴다.**
  - `gamePage.test.tsx`의 `mount()`를 `AuthContext`로 감싼다(`renderRanking`이 쓰는 값과 같은 `auth`; 훅이 `useAuth()`를 쓰므로 없으면 던진다). `gameView.test.tsx`의 `GameView` 렌더 세 곳에 `schoolStanding={{status:'idle',standing:null,minGames:null}}`를 더한다.
  - `describe('끝난 판')`에 추가(`api.get`을 경로별로 분기): ① 기록 `mmrDelta: 12`+`schoolCounted: true`이면 `/api/rankings/universities`가 `query: {period:'season'}`로 **한 번** 불리고 결과 카드에 `이긴 판이 우리 학교 기록에 쌓였어요`와 `가야 · 이번 시즌 3위 · 승률 60.0%`와 `랭킹 보기` 링크가 보인다. ② `mmrDelta: null`이면 순위 요청이 한 번도 안 나가고 학교 점수 블록이 없다. ③ `schoolCounted: false`(`mmrDelta: 12`)이면 한도 문구만 있고 순위 요청이 안 나간다. ④ 순위 요청이 실패(`ApiError 500`을 계속)해도 `MMR +12`와 반영 줄은 남고 위치 줄이 없다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/pages/gamePage.test.tsx src/features/game/play/gameView.test.tsx` → Expected: 새 테스트 FAIL(타입·연결 없음).
- [ ] **Step 3: 구현한다.** `GameView`에 prop 추가·전달, `GamePage`에서 훅 호출 후 `GameView`에 내려준다.
- [ ] **Step 4: 전체를 확인한다.** Run: `npm run check` → Expected: exit 0(포맷·린트·타입·테스트·빌드).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 결과 화면 학교 점수 연결 (#22)"`

---

### Task 5: 실서버 확인 (코드 변경 없음)

**Files:** 없음(발견한 결함은 테스트부터 써서 고친 뒤 별도 커밋).

랭킹 화면 때처럼 `main`의 백엔드를 **임시 DB**(`TZ=Asia/Seoul`, 3306 로컬 MySQL은 건드리지 않는다)로 띄우고 `preview_start ubnori-frontend`로 브라우저에서 본다. 봇·스크립트로 두 계정이 빠른 대전 한 판을 끝낸다(방법은 실행자가 정한다). 만든 계정·DB·Redis 키·임시 파일은 끝나고 모두 정리한다(내가 띄운 프로세스만 pid로 끈다).

- [ ] 정상 판(이긴 쪽 화면): `이긴 판이 우리 학교 기록에 쌓였어요` + 시즌 위치 + `랭킹 보기` → 눌러 `/ranking`으로 간다. 진 쪽 화면: `이 판이 우리 학교 기록에 들어갔어요`.
- [ ] 학교 점수에 막 반영된 값인지: 판 직후 위치의 `승/패·승률`이 `/ranking` 학교 탭과 같다(랭킹 화면을 판 직전에 열어 둔 경우 포함 — 옛 값이 안 나와야 한다).
- [ ] 반영 한도: 백엔드를 `ubnori.ranking.school.week-cap=1`(환경변수 `UBNORI_RANKING_SCHOOL_WEEKCAP=1`)로 다시 띄워 같은 회원이 두 번째 판을 끝내면 `반영 한도를 넘어 학교 기록에는 안 들어갔어요`.
- [ ] 친선전 판은 학교 점수 블록이 없다(`점수에 반영되지 않은 판이에요`만).
- [ ] 375px 화면에서 블록이 깨지지 않는다(스크린샷), 콘솔 오류 없음.
