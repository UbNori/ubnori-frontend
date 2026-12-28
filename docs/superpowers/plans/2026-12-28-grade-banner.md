# 진급 배너 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 말이 들어오면 도착한 뒤 판 가운데에 `N학년 수료` 카드를 1.5초 띄운다.

**Architecture:** 화면 훅 `useGradeBanner`가 `lastAction`의 `GRADE_UP`을 받아 두었다가 이동 연출이 끝나면 보여 준다. 카드는 윷 연출의 겹침 층(`ThrowStage`)에 자식으로 그린다. 서버·리듀서·스토어는 그대로 둔다.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-grade-banner-design.md`

## Global Constraints

- 문구: 첫 줄 `N학년 수료`(`completionLabel`), 상대면 `상대 N학년 수료`. 둘째 줄 `N+1학년 진급`, 3번째는 `졸업반`(강조색).
- 스크린리더: `1학년 수료, 2학년 진급` 꼴로 늘 있는 live 영역에서 한 번.
- 1.5초 보인다. 클릭·조작·타이머·자동 이동에 영향이 없다.
- 4번째 말, 첫 렌더, 스냅샷(번호 건너뜀), 가려진 탭, 끝난 판에는 띄우지 않는다.
- 새 진급만 배너를 바꾼다. 던지기·이동·이모티콘은 치우지 않는다.
- 색은 `tokens.css`의 토큰만 쓴다.

## Review Focus

1. 완주 이동 중이나 배너가 뜬 동안 상대가 던지거나 움직임 → 배너는 뜨고 1.5초를 채운다(작업 1).
2. 화면을 떠남 → 타이머가 남지 않는다(작업 1).
3. 이모티콘·접속 알림(같은 번호의 갱신) → 타이머가 다시 시작되지 않는다(작업 1).
4. 배너가 뜬 동안 다음 진급 → 새 배너로 바뀌고 1.5초를 새로 센다(작업 1).
5. 4번째 말로 판이 끝남 → 배너가 없다(작업 1·3).

---

### Task 1: 배너의 때 (`useGradeBanner`)

**Files:**
- Create: `src/features/game/play/useGradeBanner.ts`
- Test: `src/features/game/play/useGradeBanner.test.ts`

**Interfaces:**
- Consumes: `GameState['lastAction']`, 이벤트 `{ type: 'GRADE_UP'; seat; finishedCount; grade; graduated }`
- Produces: `BANNER_MS = 1500`, `interface GradeBanner { key: number; seat: number; finishedCount: number }`, `useGradeBanner(seq: number, lastAction: GameState['lastAction'], moving: boolean): GradeBanner | null`

- [ ] **Step 1: 실패하는 테스트** — `renderHook`(props `{seq, last, moving}`), 가짜 타이머. 테스트와 단언:
  - `이동이 끝난 뒤에 뜨고 1.5초 뒤 사라진다`(보통·StrictMode): `moving: true`로 seq 6 → `null`; `moving: false` → `{ key: 6, seat: 0, finishedCount: 1 }`; `BANNER_MS - 1` 뒤 있음, 1 더 → `null`
  - `이동 연출이 없으면 바로 뜬다`: seq 6, `moving: false` → 배너
  - `업힌 말이 함께 들어오면 마지막 학년 하나만`: 이벤트 `finishedCount` 1, 2 → 2
  - `4번째는 띄우지 않는다`: `finishedCount: 4` → `null`
  - `첫 렌더·번호 건너뜀·가려진 탭은 띄우지 않고, 건너뛰면 떠 있던 것도 치운다`
  - `던지기·이동이 와도 치우지 않는다`: 배너 뒤 seq 7(`THROWN`), seq 8(`MOVED`, `moving: true`) → 그대로, 처음부터 1.5초에 사라짐
  - `기다리는 중에 다른 행동이 와도 잊지 않는다`: `moving: true`로 seq 6(진급), seq 7(`THROWN`) → `moving: false` → key 6
  - `새 진급은 앞 배너를 바꾸고 1.5초를 새로 센다`
  - `같은 번호의 갱신은 타이머를 다시 시작하지 않는다`
  - `화면을 떠나면 타이머가 남지 않는다`: `unmount()` 뒤 `vi.getTimerCount() === 0`
- [ ] **Step 2:** `npx vitest run src/features/game/play/useGradeBanner.test.ts` → Expected: FAIL (모듈 없음)
- [ ] **Step 3: 구현** — 상태 `{ seq, pending, shown }`. 렌더 중 `setState`로 새 번호를 받는다(`useThrowShow`와 같은 꼴). 번호를 받은 렌더에서는 올리지 않고, 다음 렌더에서 `pending && !moving`이면 `shown`으로 올린다(그때는 이동 훅의 새 상태가 반영돼 있다). 타이머는 `shown.key`에만 묶는다.
- [ ] **Step 4:** 같은 명령 → Expected: PASS
- [ ] **Step 5:** `git commit -m "feat: 진급 배너의 때를 정하는 훅 (#17)"`

---

### Task 2: 배너 카드 (`GradeBannerCard`)

**Files:**
- Create: `src/features/game/play/GradeBannerCard.tsx`
- Modify: `src/features/game/play/play.css`
- Test: `src/features/game/play/gradeBannerCard.test.tsx`, `playCss.test.ts`

**Interfaces:**
- Consumes: `GradeBanner`, `completionLabel`, `SchoolBadge`
- Produces: `GradeBannerCard({ banner: GradeBanner | null, mySeat: number | null, look: SchoolLook | null | undefined })`

- [ ] **Step 1: 실패하는 테스트**
  - `배너가 없어도 live 영역은 있고 비어 있다`
  - `내 말: 학교 심볼·1학년 수료·2학년 진급, 읽어 주는 글은 "1학년 수료, 2학년 진급"` (카드는 `aria-hidden="true"`)
  - `상대 말은 "상대 1학년 수료"`
  - `3번째는 졸업반을 강조한다`: 둘째 줄 `졸업반`, 클래스 `ub-grade__next--senior`
  - `학교를 모르면 심볼 없이 글만`
  - CSS: `.ub-throw`에 `gap: var(--space-2)`, `.ub-grade__next--senior`에 `color: var(--color-danger)`
- [ ] **Step 2:** `npx vitest run src/features/game/play/gradeBannerCard.test.tsx src/features/game/play/playCss.test.ts` → Expected: FAIL
- [ ] **Step 3: 구현** — `<output className="ub-visually-hidden">`는 늘 두고, 카드 `.ub-grade`(`key={banner.key}`, `aria-hidden`)는 배너가 있을 때만. 윷 카드와 같은 바탕·그림자, 금색 테두리, 0.2초 커지며 등장(`ub-grade-in`; 동작 줄이기는 `base.css`가 이미 막는다).
- [ ] **Step 4:** 같은 명령 → Expected: PASS
- [ ] **Step 5:** `git commit -m "feat: 진급 배너 카드 (#17)"`

---

### Task 3: 게임 화면에 연결

**Files:**
- Modify: `src/features/game/play/ThrowStage.tsx`, `GameView.tsx`
- Test: `src/features/game/play/gameView.test.tsx`

**Interfaces:**
- Consumes: `useGradeBanner`, `GradeBannerCard`, `useMoveReplay(...).moving`
- Produces: `ThrowStage`의 `children?: ReactNode`(겹침 층 맨 위에 그린다)

- [ ] **Step 1: 실패하는 테스트** (`describe('GameView: 진급 배너')`)
  - `말이 참먹이까지 간 뒤에 배너가 뜬다`: 이동 중에는 `queryByText('1학년 수료, 2학년 진급')`가 없고, `STEP_MS`를 길 길이만큼 보낸 뒤 있음
  - `상대 말이 들어오면 상대 심볼과 "상대 1학년 수료"`
  - `4번째 말로 판이 끝나면 배너가 없다`
  - `배너가 뜬 동안에도 윷 던지기 버튼이 눌린다`
  - `다음 던지기의 윷 카드와 함께 보인다`
- [ ] **Step 2:** `npx vitest run src/features/game/play/gameView.test.tsx` → Expected: 새 테스트 FAIL
- [ ] **Step 3: 구현** — `const banner = useGradeBanner(game.seq, game.lastAction, replay.moving !== null)`를 `useMoveReplay` 뒤에 둔다. `<ThrowStage …><GradeBannerCard banner={banner} mySeat={mySeat} look={banner ? looks[banner.seat] : null} /></ThrowStage>`.
- [ ] **Step 4:** `npx vitest run src/features/game src/pages` → Expected: PASS
- [ ] **Step 5:** `git commit -m "feat: 진급 배너를 게임 화면에 연결 (#17)"`

---

## 마무리 확인

- 로컬 서버 + 계정 둘(상대는 스크립트)로 친선전: 내 말·상대 말이 들어올 때 배너가 도착 뒤 1.5초 보이는지, 320px에서 윷 카드와 함께 떠도 판 밖으로 넘치지 않는지. 창을 띄운 채 MutationObserver로 기록한다.
- 확인용 계정·판·Redis 키를 지우고 띄운 서버와 컨테이너를 끈다.
- `npm run check` → exit 0.
