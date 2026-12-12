# 게임 화면 이모티콘 Implementation Plan

> **For agentic workers:** 작업별로 TDD(테스트를 먼저 쓰고 실패를 본 뒤 구현)로 진행한다. 단계는 체크박스(`- [ ]`)로 추적한다.

**Goal:** 판 도중 정해진 문구 8개를 보내고, 서버가 되돌려 주는 이모티콘을 보낸 자리 쪽 말풍선으로 3초 보인다.

**Architecture:** 스토어의 받은 이모티콘을 자리별(`emotes[seat]`)로 바꾸고, 새 `EmoteBubble`(받은 지 3초 안일 때만 보임)과 `EmotePanel`(펼치는 칩, 보낸 뒤 2초 잠금)을 `GameView`에 넣는다. `GamePage`가 `connection.sendEmote`를 `onEmote`로 내려 준다. 서버 변경 없음.

**Tech Stack:** React 19, Vitest + Testing Library, `src/styles/tokens.css` 토큰.

**Spec:** `docs/superpowers/specs/2026-12-12-game-emotes-design.md`

## Global Constraints

- 화면 문구는 한국어이고 아래 표를 **글자 그대로** 쓴다(테스트가 그 문구로 찾는다).
- 코드·문구 표(서버가 정한 8개): `GOOD_LUCK` 행운을 빌어요 / `NICE` 멋져요 / `WOW` 대단해요 / `OOPS` 아차 / `THANKS` 고마워요 / `SORRY` 미안해요 / `CHEER` 응원해요 / `GG` 수고했어요. 표 순서가 칩 순서다.
- 말풍선은 받은 지 `EMOTE_SHOW_MS = 3000`ms 동안, 보낸 뒤 잠금은 `EMOTE_LOCK_MS = 2000`ms.
- CSS는 `var(--…)` 토큰만(hex 금지), 새 클래스는 `.ub-emote*`로 `src/features/game/play/play.css`에.
- 스토어·연결은 `GameView`가 모른다: `GameView`는 props만 받는다(`onEmote`).
- 커밋 메시지는 한국어, 끝에 `(#19)`. **`Co-Authored-By`·"Generated with" 줄은 쓰지 않는다**(사용자 규칙).
- 검증: `npx vitest run <파일>`, 전체는 `npm run check`.

## 배치와 문구 (Task 3·4가 따른다)

`GameView`의 위에서 아래 순서(판이 끝나면 `ResultPanel`이 위를 차지하고 이모티콘 요소는 모두 없다):
`TurnPanel` → 상대 말풍선 → 말판 → 내 말풍선 → `ActionPanel` → `EmotePanel`.
칩이 펼쳐져도 던지기·결과 고르기를 가리지 않도록 `EmotePanel`을 맨 아래에 둔다.

- 말풍선: 항상 있는 `<output className="ub-emote ub-emote--mine|--theirs">` 안에 문구(내용이 없으면 CSS `:empty`로 숨김). 내용은 받은 지 3초 안일 때만.
- `EmotePanel`: 토글 버튼 `이모티콘`(`aria-expanded`, `aria-controls`), 펼치면 `role="group"` `aria-label="이모티콘 보내기"` 안에 칩 8개(각각 `<button>` 문구).

## Review Focus

1. 재접속·새로고침(`sync`) 뒤 오래전에 받은 이모티콘이 다시 보인다 → Task 2가 "3초 지난 것은 안 보임"을 테스트한다.
2. 내 것과 상대 것이 자리가 바뀌어 보인다(`mySeat`/자리 번호 혼동) → Task 1·4.
3. 서버가 모르는 코드나 범위 밖 자리를 보내면 빈 말풍선이 뜨거나 오류가 난다 → Task 1(무시)·Task 2(모르는 코드는 안 보임).
4. 판이 끝났는데 칩·말풍선이 남는다 → Task 4.
5. 연결이 없어 못 보냈는데(`sendEmote`가 false) 잠기거나 접힌다 / 잠금 중 눌러서 한 번 더 보낸다 → Task 3.
6. 칩이 던지기·말 고르기를 가린다(DOM·배치 순서) → Task 4.

---

### Task 1: 코드·문구 표와 자리별 스토어

**Files:**
- Create: `src/features/game/play/emotes.ts`
- Modify: `src/features/game/reducer.ts`
- Test: `src/features/game/play/emotes.test.ts`, `src/features/game/reducer.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const EMOTES: readonly { code: EmoteCode; label: string }[]; // Global Constraints 표 순서 그대로, 8개
  export const EMOTE_SHOW_MS = 3000;
  export const EMOTE_LOCK_MS = 2000;
  export function emoteLabel(code: string): string | null; // 표에 없으면 null
  // reducer.ts — GameState.lastEmote를 지우고 아래로 바꾼다
  emotes: ({ emote: EmoteCode; receivedAt: number } | null)[]; // 위치가 자리 번호, 초기값 [null, null]
  ```
  `EMOTED` 방송: `seat`가 0 또는 1이 아니면 상태를 바꾸지 않고(같은 객체), 맞으면 그 자리 칸만 `{ emote, receivedAt }`로 바꾼 새 배열(다른 칸은 그대로). `seq`·`needsSync`는 지금처럼 건드리지 않는다.

- [ ] **Step 1: 실패하는 테스트를 쓴다.** `emotes.test.ts`: `EMOTES.map(e => e.code)`가 서버 코드 8개와 순서까지 같고 문구가 표와 같다; `emoteLabel('GG')`는 `'수고했어요'`, `emoteLabel('NOPE')`는 `null`. `reducer.test.ts`: 기존 "EMOTED는 seq와 상관없이 기록한다"를 `next.emotes[1]`이 `{ emote: 'GG', receivedAt: NOW }`이고 `next.emotes[0]`은 `null`이며 `seq`가 그대로임을 확인하도록 고친다; 새 테스트 — 같은 자리 두 번 받으면 뒤의 것으로 덮어쓰고 다른 자리 칸은 그대로(두 자리 모두 받으면 둘 다 남는다); 범위 밖 자리(`2`, `-1`)는 `state`가 그대로(`toBe`); 스냅샷을 받아도 `emotes`는 유지(스프레드), 초기 상태는 `[null, null]`.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/emotes.test.ts src/features/game/reducer.test.ts` → Expected: FAIL(모듈 없음, `emotes` 없음).
- [ ] **Step 3: 구현한다.** `emotes.ts`는 위 인터페이스. `reducer.ts`의 `GameState.lastEmote`와 `initialGameState`의 `lastEmote: null`, `EMOTED` 분기를 바꾼다. `lastEmote`를 읽는 곳은 `reducer.test.ts` 한 곳뿐이다(`grep -rn lastEmote src`로 확인).
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/game && npx tsc --noEmit` → Expected: PASS, 타입 오류 없음(`GameState`를 직접 만드는 다른 테스트가 `lastEmote`를 쓰면 `emotes`로 고친다).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 이모티콘 코드·문구 표와 자리별 받은 이모티콘 (#19)"`

---

### Task 2: 말풍선

**Files:**
- Create: `src/features/game/play/EmoteBubble.tsx`
- Modify: `src/features/game/play/play.css`
- Test: `src/features/game/play/emoteBubble.test.tsx`

**Interfaces:**
- Consumes: `EMOTE_SHOW_MS`, `emoteLabel`(Task 1).
- Produces: `export function EmoteBubble(props: { entry: { emote: EmoteCode; receivedAt: number } | null; mine: boolean }): JSX.Element` — 항상 `<output>` 하나를 그린다. 받은 지 `EMOTE_SHOW_MS` 안이고 `emoteLabel(entry.emote)`가 있으면 그 문구를, 아니면 비운다. 시간이 지나면 스스로 비운다(`setTimeout`으로 만료 시각까지, 언마운트·새 이모티콘이 오면 정리). `receivedAt`이 바뀌면(같은 문구를 다시 받아도) 3초를 다시 센다. 현재 시각은 `Date.now()`.

- [ ] **Step 1: 실패하는 테스트를 쓴다**(`vi.useFakeTimers()`, `vi.setSystemTime`). ① 방금 받은(`receivedAt = Date.now()`) `GG`는 `수고했어요`를 `<output>`에 보인다(`mine`이면 `ub-emote--mine`, 아니면 `--theirs` 클래스). ② 2999ms 뒤엔 보이고 3000ms 뒤엔 `<output>`이 비어 있다(`toBeEmptyDOMElement`). ③ 받은 지 10초 된 항목(`receivedAt = now - 10000`)은 처음부터 비어 있다(재접속 뒤 옛 이모티콘). ④ 같은 문구를 2초 뒤 다시 받으면(`receivedAt` 갱신 rerender) 그 시점부터 3초 더 보인다. ⑤ 모르는 코드(`'NOPE' as EmoteCode`)는 비어 있다. ⑥ `entry`가 `null`이면 비어 있고 오류가 없다. ⑦ 언마운트 뒤 타이머가 남아 경고를 내지 않는다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/emoteBubble.test.tsx` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.** 만료 시각 `receivedAt + EMOTE_SHOW_MS`까지 남은 시간(≤0이면 즉시 비움)으로 `setTimeout` 하나를 건다. 보임 여부는 `useState`의 "지금"을 타이머가 갱신해 파생한다(효과 안에서 동기 `setState`를 부르지 않는다: 이 저장소의 `oxlint` 규칙, `countdown.ts`의 `useRemainingSeconds`가 같은 패턴). CSS: `.ub-emote`(토큰만, 말풍선 모양: 둥근 테두리·`var(--color-surface)`·`var(--shadow-md)`, `.ub-emote:empty { display: none; }`, `--mine`은 오른쪽, `--theirs`는 왼쪽 정렬).
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/game/play` → Expected: PASS(`playCss.test.ts`의 hex 금지 검사 포함).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 이모티콘 말풍선 (#19)"`

---

### Task 3: 이모티콘 선택

**Files:**
- Create: `src/features/game/play/EmotePanel.tsx`
- Modify: `src/features/game/play/play.css`
- Test: `src/features/game/play/emotePanel.test.tsx`

**Interfaces:**
- Consumes: `EMOTES`, `EMOTE_LOCK_MS`(Task 1), `Button`(`@/shared/ui`).
- Produces: `export function EmotePanel(props: { onSend(code: EmoteCode): boolean }): JSX.Element`.
  - 토글 버튼 `이모티콘`: 누르면 펼치고(`aria-expanded="true"`), 다시 누르면 접는다. 펼쳐진 동안 `role="group"` `aria-label="이모티콘 보내기"` 안에 칩 8개(표 순서, 각 `<button type="button">` 문구).
  - 칩을 누르면 `onSend(code)`를 한 번 부른다. 결과가 `true`면 접고, 토글 버튼으로 포커스를 돌리고, `EMOTE_LOCK_MS` 동안 잠근다(잠금 중 토글은 `aria-disabled="true"`이고 눌러도 펼치지 않는다 — `disabled`는 포커스를 잃어 쓰지 않는다). 결과가 `false`면 접지도 잠그지도 않는다(그대로 펼쳐 있다).
  - 잠금 타이머는 언마운트에서 정리한다.

- [ ] **Step 1: 실패하는 테스트를 쓴다**(가짜 타이머). ① 처음엔 칩이 없고 토글 `aria-expanded="false"`; 누르면 칩 8개가 표 순서로 보이고 그룹 이름이 `이모티콘 보내기`. ② `수고했어요` 칩을 누르면 `onSend`가 `'GG'`로 한 번 불리고 접히며 포커스가 토글에 있다. ③ 보낸 직후 토글은 `aria-disabled="true"`이고 누르면 펼쳐지지 않으며, 2000ms 뒤 `aria-disabled`가 없어지고 다시 펼 수 있다. ④ `onSend`가 `false`를 돌려주면 펼친 채 그대로이고 토글이 잠기지 않으며 다시 칩을 눌러 한 번 더 보낼 수 있다. ⑤ 잠금 중 토글을 아무리 눌러도 `onSend`는 더 불리지 않는다. ⑥ 같은 토글을 눌러 접을 수 있다. ⑦ 언마운트 뒤 타이머 경고가 없다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/emotePanel.test.tsx` → Expected: FAIL(모듈 없음).
- [ ] **Step 3: 구현한다.** 펼침 여부와 잠금은 `useState`, 잠금 해제는 `setTimeout`(`useRef`에 담아 정리). 칩 클릭 핸들러가 `onSend` 결과로 분기한다. 토글 `ref`로 포커스를 옮긴다(접힌 뒤 칩이 사라지므로 `requestAnimationFrame`이 아니라 클릭 핸들러 안에서 접은 뒤 효과로). CSS: 칩 줄은 줄바꿈 가능한 flex(`gap: var(--space-2)`), 칩은 `Button variant="secondary"` 크기로 터치 가능(최소 높이 토큰), 토글 `aria-disabled` 스타일은 흐리게.
- [ ] **Step 4: 통과를 확인한다.** Run: `npx vitest run src/features/game/play` → Expected: PASS.
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 이모티콘 선택 칩과 2초 잠금 (#19)"`

---

### Task 4: 게임 화면 연결

**Files:**
- Modify: `src/features/game/play/GameView.tsx`, `src/pages/GamePage.tsx`
- Test: `src/features/game/play/gameView.test.tsx`, `src/pages/gamePage.test.tsx`

**Interfaces:**
- Consumes: `EmoteBubble`(Task 2), `EmotePanel`(Task 3), `GameState.emotes`(Task 1).
- Produces: `GameViewProps`에 필수 `onEmote(code: EmoteCode): boolean`. `GameView`는 `game.phase !== 'over'`일 때만 위 "배치" 순서로 상대 말풍선(`game.emotes[opponentSeat]`, `mine={false}`; 상대 자리를 모르면 그리지 않는다)·내 말풍선(`game.emotes[mySeat]`, `mine`; 내 자리를 모르면 그리지 않는다)·`EmotePanel`(`onSend={onEmote}`)을 그린다. `GamePage`는 `onEmote={(code) => connection.sendEmote(code)}`를 내려 준다.

- [ ] **Step 1: 테스트를 맞추고 실패를 쓴다.**
  - `gameView.test.tsx`: `view()` 헬퍼가 `onEmote`(기본 `vi.fn(() => true)`)를 넘기게 하고 `onEmote`를 돌려 준다. 새 테스트 — ① `mySeat = 0`일 때 `emotes[1]`(`GG`, 방금 받음)은 상대 말풍선(`.ub-emote--theirs`)에, `emotes[0]`(`NICE`)은 내 말풍선(`--mine`)에 보이고 서로 바뀌지 않는다(`mySeat = 1`로 바꾸면 반대). ② DOM 순서: 상대 말풍선 < 말판(`svg`) < 내 말풍선 < 던지기 버튼 < `이모티콘` 버튼. ③ `phase: 'over'`(`winnerSeat` 있음)면 `이모티콘` 버튼도 말풍선 `<output>`(`.ub-emote`)도 없다. ④ 내 차례가 아니어도 `이모티콘` 버튼이 있다. ⑤ 칩을 누르면 `onEmote`가 그 코드로 불린다. ⑥ `mySeat`가 `null`(모름)이면 말풍선은 그리지 않고 오류가 없다.
  - `gamePage.test.tsx`: 기존 연결 테스트가 쓰는 방식(`connection` 대체 객체)으로, 칩 클릭 → `sendEmote('GG')` 호출을 확인하고, `sendEmote`가 `false`를 돌려주면 펼친 채 남는다.
- [ ] **Step 2: 실패를 확인한다.** Run: `npx vitest run src/features/game/play/gameView.test.tsx src/pages/gamePage.test.tsx` → Expected: 새 테스트 FAIL.
- [ ] **Step 3: 구현한다.** `GameView`에 props 추가와 요소 배치, `GamePage`에 `onEmote` 전달. `GameView`의 다른 호출처(테스트 헬퍼 등)가 필수 prop 때문에 타입 오류가 나면 채운다.
- [ ] **Step 4: 전체를 확인한다.** Run: `npm run check` → Expected: exit 0(린트·타입·전체 테스트·빌드).
- [ ] **Step 5: 커밋한다.** `git add src && git commit -m "feat: 게임 화면에 이모티콘 말풍선과 선택 연결 (#19)"`

---

### Task 5: 실서버 확인 (코드 변경 없음)

**Files:** 없음(발견한 결함은 테스트부터 써서 고친 뒤 별도 커밋).

임시 DB(`TZ=Asia/Seoul`, 로컬 MySQL 3306은 건드리지 않는다)로 백엔드 main을 띄우고 `preview_start ubnori-frontend`로 브라우저에서 본다. 가입시킨 계정 둘을 ACTIVE+학교로 만들고, 브라우저 계정이 빠른 대전에 들어간 뒤 두 번째 계정을 `curl`로 대기열에 넣어 판을 만든다(두 번째는 연결하지 않는다). 끝나면 만든 계정·DB·Redis 키(시작 전 목록과 비교)·프로세스(내가 띄운 것만 pid로)·임시 파일·컨테이너(원래 꺼져 있었다)를 모두 정리한다.

- [ ] 판 화면에서 `이모티콘`을 펼쳐 칩 8개의 문구가 표와 같다.
- [ ] 칩을 누르면 서버가 되돌려 준 내 말풍선이 말판 아래에 3초 보였다 사라지고, 그 2초 동안 토글이 잠겨 있다(콘솔에 `EMOTE_COOLDOWN` 알림 없음).
- [ ] 잠금이 풀린 뒤 같은 문구를 다시 보내면 말풍선이 다시 3초 보인다. 다른 문구를 연달아 보내면 문구가 바뀐다.
- [ ] 던지기 버튼과 칩이 겹치지 않는다(칩을 펼친 채 던지기 가능). 375px 화면에서 칩이 줄바꿈되고 가로로 넘치지 않는다.
- [ ] 판이 끝나면(상대 이탈 기권) 칩·말풍선이 없고 결과 카드가 보인다.
- [ ] **상대의 말풍선은 상대가 연결돼야 해서 실서버로 못 본다**: 단위 테스트로만 확인했다고 PR에 적는다.
