# 휴학계 도장 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 말이 잡히면 잡는 말이 도착한 뒤 그 칸에 잡힌 말과 `휴학` 도장을 1.2초 보인다.

**Architecture:** 진급 배너의 "받아 두었다가 도착한 뒤 잠깐 보이기"를 공용 훅 `useArrivalCue`로 뽑고, 배너와 `useCaptureStamp`가 함께 쓴다. 도장은 `BoardView`가 말들 위에 그린다. 서버·리듀서·스토어는 그대로 둔다.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, SVG.

**Spec:** `docs/superpowers/specs/2026-12-28-capture-stamp-design.md`

## Global Constraints

- 도장 글자 `휴학`, 스크린리더 `상대 말 N개 휴학` / `내 말 N개 휴학`(N은 잡힌 말 수). 늘 있는 live 영역에서 한 번.
- 1.2초 보인다. 클릭·조작·타이머·자동 이동에 영향이 없다.
- 첫 렌더, 스냅샷(번호 건너뜀), 가려진 탭, 끝난 판에는 띄우지 않는다.
- 새로 잡을 때만 도장을 바꾼다. 던지기·이동·이모티콘은 치우지 않는다.
- 색은 `tokens.css`의 토큰만 쓴다. `동작 줄이기`는 `styles/base.css`의 공용 규칙이 맡는다.

## Review Focus

1. 잡는 말이 걷는 중이거나 도장이 뜬 뒤 다음 던지기·이동이 옴 → 도장은 도착 때 뜨고 1.2초를 채운다(작업 1·3).
2. 남은 결과로 도장 밑의 내 말을 바로 눌러야 함 → 눌린다(작업 2).
3. 가장자리 칸(0·5·10·15)에서 잡힘 → 도장이 잘리지 않는다(작업 2).
4. 새로고침·재접속, 가려진 탭 → 도장이 없다(작업 1).
5. 도장이 뜬 채 기권·시간 초과로 판이 끝남 → 사라진다(작업 3).

---

### Task 1: 도착한 뒤 잠깐 보이는 공용 훅과 도장의 때

**Files:**

- Create: `src/features/game/play/useArrivalCue.ts`, `src/features/game/play/useCaptureStamp.ts`
- Modify: `src/features/game/play/useGradeBanner.ts`
- Test: `src/features/game/play/useCaptureStamp.test.ts`

**Interfaces:**

- Produces:

```ts
// useArrivalCue.ts: `read`가 값을 주는 행동만 받아 두었다가, 그 이동이 도착하면 `ms` 동안 돌려준다. `key`는 행동 번호.
export function useArrivalCue<T extends object>(
  seq: number,
  lastAction: GameState['lastAction'],
  movingSeq: number | null,
  ms: number,
  read: (events: GameEventMessage[]) => T | null,
): (T & { key: number }) | null;

// useCaptureStamp.ts
export const STAMP_MS = 1200;
export interface CaptureStamp {
  key: number;
  /** 잡힌 편. */
  seat: number;
  count: number;
  node: number;
}
export function useCaptureStamp(
  seq: number,
  lastAction: GameState['lastAction'],
  movingSeq: number | null,
): CaptureStamp | null;
```

`useGradeBanner`의 이름·시그니처·`BANNER_MS`는 그대로다.

- [ ] **Step 1: 실패하는 테스트 쓰기** (`useCaptureStamp.test.ts`, 준비 코드는 `useGradeBanner.test.ts`와 같은 꼴)

```ts
const captured = (seq: number, node = 7): Last => ({
  seq,
  auto: false,
  events: [{ type: 'CAPTURED', seat: 0, capturedSeat: 1, pieceIds: [0, 2], node }],
});

it('도착한 뒤에 잡힌 편·개수·칸이 나오고 1.2초 뒤 사라진다', () => {
  const { result, rerender } = setup();
  rerender({ seq: 6, last: captured(6), movingSeq: 6 });
  expect(result.current).toBeNull();

  rerender({ seq: 6, last: captured(6), movingSeq: null });
  expect(result.current).toEqual({ key: 6, seat: 1, count: 2, node: 7 });

  advance(STAMP_MS - 1);
  expect(result.current).not.toBeNull();
  advance(1);
  expect(result.current).toBeNull();
});

it('첫 렌더와 건너뛴 번호에는 뜨지 않는다', () => {
  const first = renderHook(() => useCaptureStamp(6, captured(6), null));
  expect(first.result.current).toBeNull();

  const { result, rerender } = setup();
  rerender({ seq: 9, last: captured(9), movingSeq: null });
  expect(result.current).toBeNull();
});

it('가려진 탭에서 잡히면 뜨지 않는다', () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const { result, rerender } = setup();
  rerender({ seq: 6, last: captured(6), movingSeq: null });
  rerender({ seq: 6, last: captured(6), movingSeq: null });
  expect(result.current).toBeNull();
});

it('잡기가 없는 행동은 도장을 두고, 새로 잡으면 바꿔서 다시 센다', () => {
  const { result, rerender } = setup();
  rerender({ seq: 6, last: captured(6), movingSeq: null });
  rerender({ seq: 6, last: captured(6), movingSeq: null });
  advance(1000);

  rerender({ seq: 7, last: thrown(7), movingSeq: null });
  expect(result.current?.key).toBe(6);

  rerender({ seq: 8, last: captured(8, 3), movingSeq: null });
  rerender({ seq: 8, last: captured(8, 3), movingSeq: null });
  expect(result.current).toMatchObject({ key: 8, node: 3 });
  advance(STAMP_MS - 1);
  expect(result.current).not.toBeNull();
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/game/play/useCaptureStamp.test.ts`
Expected: FAIL (`./useCaptureStamp` 없음)

- [ ] **Step 3: 구현.** `useGradeBanner`의 상태·`observe`·효과를 `useArrivalCue`로 옮긴다(`GRADE_UP`을 읽고 `finishedCount >= 4`를 거르는 것은 `useGradeBanner`의 `read`). `useCaptureStamp`의 `read`는 `CAPTURED`에서 `{ seat: capturedSeat, count: pieceIds.length, node }`.

- [ ] **Step 4: 통과 확인** — 배너의 기존 테스트가 뽑아내기를 지킨다.

Run: `npx vitest run src/features/game/play`
Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 휴학 도장의 때를 정하는 훅 (#17)`

### Task 2: 말판의 도장 그림

**Files:**

- Create: `src/features/game/board/CaptureStamp.tsx`
- Modify: `src/features/game/board/BoardView.tsx`, `src/features/game/board/board.css`
- Test: `src/features/game/board/boardView.test.tsx`, `src/features/game/board/boardCss.test.ts`

**Interfaces:**

- Produces: `BoardView`의 새 속성 `stamp?: { key: number; seat: number; count: number; node: number } | null`
- `CaptureStamp`: `{ x: number; y: number; count: number; look: SchoolLook; mine: boolean }`. 바깥 `<g class="ub-stamp" aria-hidden="true" transform="translate(x y)">`, 그 안에 흐린 `PieceMarker`(`.ub-stamp__ghost`)와 잉크 묶음(`.ub-stamp__ink`: 고리 `.ub-stamp__ring`(r=28), 기울인 띠 `.ub-stamp__band`, 글자 `.ub-stamp__text`).

- [ ] **Step 1: 실패하는 테스트 쓰기**

```tsx
describe('BoardView: 휴학 도장', () => {
  const stamp = (seat: number, node = 7, count = 1) => ({ key: 6, seat, count, node });
  const drawn = (container: HTMLElement) => container.querySelector('.ub-stamp');

  it('잡힌 칸에 잡힌 말과 도장을 맨 위에 그린다', () => {
    const { container } = board({ stamp: stamp(1, 7, 2) });

    expect(drawn(container)).toHaveAttribute('transform', `translate(${NODES[7].x} ${NODES[7].y})`);
    expect(drawn(container)).toHaveAttribute('aria-hidden', 'true');
    expect(drawn(container)).toHaveTextContent('2');
    expect(drawn(container)).toHaveTextContent('휴학');
    expect(drawn(container)?.querySelector('.ub-piece--theirs')).not.toBeNull();
    expect(container.querySelector('svg')?.lastElementChild).toBe(drawn(container));
  });

  it.each([
    [1, '상대 말 1개 휴학'],
    [0, '내 말 1개 휴학'],
  ])('%i번 자리 말이 잡히면 "%s"라고 읽어 준다', (seat, text) => {
    board({ stamp: stamp(seat) });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('도장이 없으면 그림도 알림 글도 없다', () => {
    const { container } = board({ stamp: null });
    expect(drawn(container)).toBeNull();
    expect(screen.queryByText(/휴학/)).toBeNull();
  });

  it('가장자리 칸에서도 고리가 판 안에 든다', () => {
    const { container } = board({ stamp: stamp(1, 0) });
    const radius = Number(container.querySelector('.ub-stamp__ring')?.getAttribute('r'));
    // 고리 선의 바깥 절반(2)까지 판(400) 안이어야 한다.
    expect(NODES[0].x + radius + 2).toBeLessThanOrEqual(400);
  });
});
```

`boardCss.test.ts`:

```ts
it('휴학 도장은 밑의 말 누름을 막지 않고, 붉은 잉크로 찍힌다', () => {
  expect(rule('.ub-stamp')).toContain('pointer-events: none');
  expect(rule('.ub-stamp__ghost')).toContain('opacity:');
  expect(rule('.ub-stamp__ink')).toContain('animation: ub-stamp-in 0.2s');
  expect(rule('.ub-stamp__ring')).toContain('stroke: var(--color-danger)');
  expect(rule('.ub-stamp__ring')).toContain('stroke-width: 4');
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/game/board`
Expected: FAIL (도장 그림·규칙 없음)

- [ ] **Step 3: 구현.** `BoardView`는 움직이는 말 뒤(맨 위)에 `<CaptureStamp key={stamp.key} …>`를 그리고, `svg` 밖에 늘 있는 `<output className="ub-visually-hidden">`을 둔다. `ub-stamp-in`은 `scale(1.8)`·투명에서 제자리로. `transform` 속성과 CSS 애니메이션이 서로 덮지 않게 애니메이션은 안쪽 `<g>`에 건다.

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/features/game/board`
Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 말판에 휴학 도장 그리기 (#17)`

### Task 3: 게임 화면에 연결

**Files:**

- Modify: `src/features/game/play/GameView.tsx`
- Test: `src/features/game/play/gameView.test.tsx`

**Interfaces:**

- Consumes: `useCaptureStamp`(작업 1), `BoardView`의 `stamp`(작업 2)

- [ ] **Step 1: 실패하는 테스트 쓰기** (`describe('GameView: 휴학계 도장')`)

```ts
const TEXT = '상대 말 1개 휴학';
// 칸 1의 내 말이 칸 2의 상대 말을 잡는다.
const sidesAt = (done: boolean): PieceInfo[][] => [
  [on(0, done ? 2 : 1), ...start().slice(1)],
  [done ? waiting(0) : on(0, 2), ...start().slice(1)],
];
const move = {
  type: 'MOVED',
  seat: 0,
  step: {
    pieceIds: [0],
    result: 'DO',
    from: 1,
    path: [2],
    to: 2,
    finished: false,
    returnedToWaiting: false,
    stackedWith: [],
  },
  turn: turn(1),
} as const;
const captured = () => {
  const screenView = view(state({ sides: sidesAt(false) }));
  screenView.update(
    state({
      seq: 6,
      sides: sidesAt(true),
      lastAction: {
        seq: 6,
        auto: false,
        events: [move, { type: 'CAPTURED', seat: 0, capturedSeat: 1, pieceIds: [0], node: 2 }],
      },
    }),
  );
  return screenView;
};
const walk = () => {
  act(() => vi.advanceTimersByTime(STEP_MS));
  act(() => vi.advanceTimersByTime(STEP_MS));
};
const stamp = () => document.querySelector('.ub-stamp');

it('잡는 말이 도착한 뒤에 도장이 뜬다. 그 전에는 잡힐 말이 판에 있다', () => {
  captured();
  expect(stamp()).toBeNull();
  expect(screen.getByRole('img', { name: /^상대 말 1개, (?!이동)/ })).toBeInTheDocument();

  walk();

  expect(stamp()).not.toBeNull();
  expect(screen.getByText(TEXT)).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: /^상대 말/ })).toBeNull();
});

it('잡은 뒤 바로 던져도 도장이 남고, 1.2초 뒤 사라진다', () => {
  const { update } = captured();
  walk();
  update(
    state({
      seq: 7,
      sides: sidesAt(true),
      lastAction: {
        seq: 7,
        auto: false,
        events: [{ type: 'THROWN', seat: 0, result: 'GAE', turn: turn(0, ['GAE']) }],
      },
    }),
  );
  expect(stamp()).not.toBeNull();

  act(() => vi.advanceTimersByTime(STAMP_MS));
  expect(stamp()).toBeNull();
});

it('판이 끝나면 치운다', () => {
  const { update } = captured();
  walk();
  update(
    state({
      seq: 7,
      sides: sidesAt(true),
      phase: 'over',
      winnerSeat: 0,
      endReason: 'FORFEIT',
      lastAction: {
        seq: 7,
        auto: false,
        events: [{ type: 'GAME_OVER', winnerSeat: 0, reason: 'FORFEIT' }],
      },
    }),
  );
  expect(stamp()).toBeNull();
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/game/play/gameView.test.tsx`
Expected: FAIL (도장 없음)

- [ ] **Step 3: 구현.** `useGradeBanner` 다음에 `useCaptureStamp(game.seq, game.lastAction, replay.moving?.seq ?? null)`를 부르고, `BoardView`에 `stamp={game.phase === 'over' ? null : stamp}`를 준다.

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/features/game src/pages`
Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 휴학 도장을 게임 화면에 연결 (#17)`

---

## 마무리 확인

- 로컬 서버와 두 계정(상대는 스크립트)으로 친선전을 두며 확인한다.
  - 도장은 잡는 말이 도착한 뒤 약 1.2초. 내가 잡을 때와 잡힐 때 모두.
  - 찍히는 동안과 뒤에 도장의 중심이 칸의 중심에 있다. 320px 폭에서 잘리지 않고 `휴학`이 읽힌다.
  - 화면에 보이는 창에서 `MutationObserver`로 뜬 때와 사라진 때를 기록한다.
- 확인용 계정·판·Redis 키를 지우고, 띄운 서버·컨테이너를 끄고, `.claude/launch.json`을 되돌린다.
- `npm run check`가 exit 0(커밋은 통과했을 때만).
