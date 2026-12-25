# 말 칸 단위 이동 애니메이션 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `MOVED` 행동이 오면 말이 지나는 칸을 한 칸씩 밟아 도착하는 모습을 보여 준다(#15).

**Architecture:** 리듀서·스토어는 그대로 두고, 화면용 훅 `useMoveReplay`가 "지금 그릴 말 배치 + 움직이는 말 하나"를 만든다. `BoardView`는 움직이는 말을 따로 그리고 CSS `transform` 전환으로 칸 사이를 잇는다.

**Tech Stack:** React 19, TypeScript, SVG + CSS transition, Vitest + Testing Library. 새 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-12-25-move-animation-design.md`

## Global Constraints

- 한 칸에 `STEP_MS = 180`ms. 보여 주지 못한 이동(지금 것 포함)이 `MAX_QUEUED = 3`개를 넘으면 모두 버리고 최신을 그린다.
- 바로 도착: 첫 렌더, 번호가 바로 다음이 아닐 때(스냅샷·건너뜀), `prefers-reduced-motion: reduce`, `document.hidden`, 밀림 초과.
- `reducer.ts`·`gameStore.ts`·서버는 고치지 않는다. 규칙을 판정하지 않는다.
- 색은 토큰만(`board.css`에 16진수 금지). 화면 글자는 한국어.
- 커밋 메시지는 한국어, attribution 줄 없음.

## Review Focus

1. 재생 도중 재접속 스냅샷이 옴 → 남은 연출을 버리고 최신 배치(작업 1 테스트).
2. 재생 도중 화면을 떠남(로비로) → 타이머가 남지 않음(작업 1 테스트).
3. 업힌 묶음이 함께 날아감 → 묶음 그대로 참먹이까지 가고, 그 뒤에 졸업 수가 함께 늘어남(작업 1 테스트).
4. 잡힌 내 말이 아직 판에 보이는 동안 내 차례가 옴 → 보이는 자리와 서버 자리가 다른 말은 눌리지 않음(작업 2 테스트).
5. 움직이는 말이 눌러야 할 말 위를 지나감 → 클릭이 아래 말에 닿음(작업 2 CSS 테스트).

---

### Task 1: 이동 재생 훅

**Files:**
- Create: `src/features/game/board/useMoveReplay.ts`
- Test: `src/features/game/board/useMoveReplay.test.ts`

**Interfaces:**
- Consumes: `PieceInfo`, `MoveStep`(`../protocol`), `GameState['lastAction']`(`../reducer`).
- Produces:
  - `export const STEP_MS = 180; export const MAX_QUEUED = 3;`
  - `export interface MovingPiece { key: string; seat: number; pieceIds: number[]; node: number }`
  - `export function routeOf(step: MoveStep): number[]`
  - `export function useMoveReplay(sides: PieceInfo[][], seq: number, lastAction: GameState['lastAction']): { sides: PieceInfo[][]; moving: MovingPiece | null }`
  - `export function settledPieceIds(shown: PieceInfo[], real: PieceInfo[], ids: number[]): number[]`

- [ ] **Step 1: 실패하는 테스트 작성**

`renderHook` + 가짜 타이머. 도우미: `on(id, node)`, `waiting(id)`, `finished(id)`, `moved(seq, seat, pieceIds, from, path, extra)`(lastAction 만들기). `tick = () => act(() => vi.advanceTimersByTime(STEP_MS))`.

| 테스트 이름 | 입력 → 단언 |
|---|---|
| `지나는 칸은 출발 칸, 길, (날기면) 참먹이 순서다` | `routeOf`: from 0 path [1,2,3] → `[0,1,2,3]`; from 19 path [] finished → `[19,0]`; from 17 path [18,19] finished → `[17,18,19,0]`; from 1 path [0] returnedToWaiting → `[1,0]` |
| `다음 번호의 이동은 칸을 하나씩 밟고 끝나면 최신 배치가 된다` | 말 0이 3→5(path [4,5]). 직후 `moving.node` 3, `sides[0]`에 말 0 없음 → tick 4 → tick 5 → tick `moving` null, `sides`가 새 배치 |
| `잡히는 말은 도착할 때까지 제자리에 있다` | 상대 말이 4에서 내 말(node 5)을 잡음. 재생 중 `sides[0]`의 말 0은 `on(0,5)`, 끝나면 `waiting(0)` |
| `업힌 묶음이 날면 함께 참먹이까지 간 뒤 졸업 수가 는다` | pieceIds [0,1] from 19 finished. 재생 중 `sides[0]`에 0·1 없음, `moving.pieceIds` [0,1], tick 뒤 node 0, 한 번 더 뒤 둘 다 `finished` |
| `이동이 아닌 다음 행동은 재생을 끊지 않는다` | 재생 중 THROWN(seq+1, 같은 sides) → `moving` 유지, 이어서 끝까지 |
| `연달은 이동은 차례대로 보인다` | 두 MOVED를 연달아. 첫 재생이 끝난 뒤 두 번째가 시작, `moving.key`가 다름, 사이에 `sides`는 첫 이동 뒤 배치에서 두 번째 말만 뺀 것 |
| `첫 렌더의 lastAction은 재생하지 않는다` | 처음부터 lastAction이 MOVED → `moving` null |
| `번호가 건너뛰면 바로 최신이다` | seq 5→8 → `moving` null |
| `재생 중 스냅샷이 오면 남은 것을 버린다` | 재생 중 seq+1, lastAction은 이전 그대로, 새 sides → `moving` null, `sides` 새 것 |
| `동작 줄이기면 바로 도착한다` | `vi.stubGlobal('matchMedia', () => ({ matches: true }))` → `moving` null |
| `화면이 가려져 있으면 바로 도착한다` | `vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)` → `moving` null |
| `밀린 이동이 3개를 넘으면 최신으로 건너뛴다` | MOVED 3개까지는 `moving` 있음, 4번째에 null |
| `StrictMode에서도 한 칸씩 간다` | `wrapper: StrictMode`, tick마다 node가 4, 5 |
| `사라지면 타이머가 남지 않는다` | 재생 중 `unmount()` → `vi.getTimerCount()` 0 |
| `보이는 자리와 서버 자리가 같은 말만 남긴다` | `settledPieceIds([on(0,5), waiting(1)], [waiting(0), waiting(1)], [0,1,2])` → `[1]` |

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/game/board/useMoveReplay.test.ts`
Expected: FAIL (`./useMoveReplay`를 찾지 못함)

- [ ] **Step 3: 구현**

렌더 중 상태 갱신으로 새 번호를 받아야 최신 배치가 한 프레임 보였다가 되돌아가는 일이 없다. 뼈대:

```ts
interface Job { key: string; seat: number; pieceIds: number[]; route: number[]; before: PieceInfo[][] }
const [state, setState] = useState({ seq, sides, queue: [] as Job[], at: 0 });
if (state.seq !== seq) setState(observe(state, sides, seq, lastAction));
```

`observe`: 번호가 `state.seq + 1`이고 `lastAction.seq === seq`가 아니면 `queue: []`. 맞는데 `MOVED`가 없으면 `queue` 유지. `MOVED`면 `before: state.sides`인 작업을 뒤에 붙이고, 연출 금지(동작 줄이기·가려짐)거나 길이가 `MAX_QUEUED`를 넘으면 `queue: []`. 큐를 비우거나 앞 작업이 없었으면 `at: 0`.

타이머(`useEffect`, 맨 앞 작업과 `at`에 의존): `STEP_MS` 뒤 `at + 1`; `at`이 `route.length - 1`이었으면 맨 앞 작업을 빼고 `at: 0`.

반환: 맨 앞 작업이 있으면 `sides`는 `before`에서 그 `seat`의 `pieceIds`를 뺀 것, `moving.node`는 `route[at]`, `key`는 `moving-<seq>`. 없으면 인자 `sides`와 `null`.

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/features/game/board/useMoveReplay.test.ts`
Expected: PASS (15 tests)

- [ ] **Step 5: 커밋**

```bash
git add src/features/game/board/useMoveReplay.ts src/features/game/board/useMoveReplay.test.ts
git commit -m "feat: 말 이동 재생 훅 (#15)"
```

---

### Task 2: 판과 게임 화면에 연결

**Files:**
- Modify: `src/features/game/board/PieceMarker.tsx`, `BoardView.tsx`, `board.css`, `src/features/game/play/GameView.tsx`
- Test: `src/features/game/board/boardView.test.tsx`, `boardCss.test.ts`, `src/features/game/play/gameView.test.tsx`

**Interfaces:**
- Consumes: 작업 1의 `useMoveReplay`, `settledPieceIds`, `MovingPiece`, `STEP_MS`.
- Produces: `BoardView` prop `moving?: MovingPiece | null`, `PieceMarker` prop `moving?: boolean`.

- [ ] **Step 1: 실패하는 테스트 작성**

`boardView.test.tsx`:
- `움직이는 말은 칸 자리에 transform으로 놓고 누를 수 없다`: `moving={{ key: 'moving-6', seat: 0, pieceIds: [0, 1], node: 7 }}`, `pick`에 0 → 이름 `내 말 2개, 이동 중`, role `img`, 클래스 `ub-piece--moving`, `style.transform`이 `translate(<NODES[7].x>px, <NODES[7].y>px)`, 숫자 `2`.
- `참먹이 위의 움직이는 말도 그린다`: `node: 0`, `seat: 1` → 이름 `상대 말 1개, 이동 중`.

`boardCss.test.ts`:
- `움직이는 말은 부드럽게 옮기고 클릭을 가로채지 않는다`: `rule('.ub-piece--moving')`에 `transition: transform`, `pointer-events: none`.

`gameView.test.tsx` (`describe('GameView: 이동 연출')`):
- `이동이 오면 같은 말 요소가 칸을 따라가고 도착하면 제자리 말이 된다`: seq 5 → 6(MOVED, 3→5). `이동 중` 요소를 잡아 두고 tick마다 같은 노드인지(`toBe`), 마지막에 사라지고 `내 말 1개, …` 말이 생김.
- `움직이는 동안 다른 말은 눌리고, 움직인 말은 도착한 뒤에 눌린다`: 내 말 두 곳, 대기 결과 두 종류. 다음 결과를 고르면 서 있는 말은 `눌러서 움직이기`, 움직이는 말은 도착 전에는 없고 도착 뒤에 생김.
- `잡힌 내 말이 아직 보이는 동안에는 눌리지 않는다`: 상대 이동이 내 말(node 7)을 잡은 행동 직후 내 차례 상태 → node 7의 내 말 이름에 `눌러서 움직이기` 없음.

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/game/board src/features/game/play/gameView.test.tsx`
Expected: FAIL (새 테스트만)

- [ ] **Step 3: 구현**

- `PieceMarker`: `moving`이면 `transform` 속성 대신 `style={{ transform: 'translate(Xpx, Ypx)' }}`, 클래스 `ub-piece--moving`.
- `BoardView`: 서 있는 말 뒤(맨 위)에 `key={moving.key}`인 `PieceMarker` 하나. 칸은 `nodeAt(node)`, 이름은 `<내|상대> 말 N개, 이동 중`, `onPick` 없음.
- `board.css`: `.ub-piece--moving { transition: transform 0.18s ease-in-out; pointer-events: none; }` (`STEP_MS`와 같은 값이라고 주석).
- `GameView`: `const replay = useMoveReplay(game.sides, game.seq, game.lastAction)`. `BoardView`에 `replay.sides`·`replay.moving`. `pick`의 `pieceIds`만 `settledPieceIds(replay.sides[mySeat], game.sides[mySeat], candidates)`로 바꾼다. 자동 이동(`autoMove`)은 지금처럼 `candidates`를 쓴다.

- [ ] **Step 4: 통과 확인**

Run: `npm run check`
Expected: 종료 코드 0 (format·lint·typecheck·test·build)

- [ ] **Step 5: 커밋**

```bash
git add src/features/game
git commit -m "feat: 말이 칸을 따라 움직이게 (#15)"
```

---

## 마무리 확인

- 로컬 서버에서 계정 두 개로 한 판을 두며 확인: 말 올리기, 지름길, 잡기, 업기, 연달은 이동(윷·모), 320px 폭, 새로고침 뒤 연출 없음. 확인용 계정은 지운다.
- Run: `npm run check` — Expected: 종료 코드 0.
