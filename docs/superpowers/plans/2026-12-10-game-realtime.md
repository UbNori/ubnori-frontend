# 게임 실시간 연결·상태 (PR 1/5, 프런트 #18) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 서버의 STOMP 메시지로 한 판의 상태를 정확히 맞추는 연결 관리와 상태 저장소를 만든다(화면은 없다).

**Architecture:** 연결(`connection.ts`)은 React 밖의 객체이고 `Transport` 인터페이스 뒤에서 `@stomp/stompjs`를 쓴다. 상태는 Zustand 스토어(`gameStore.ts`)에 두고, 메시지를 상태로 바꾸는 규칙(`seq` 처리)은 순수 함수(`reducer.ts`)에 둔다. 화면은 스토어를 구독하고 `ConnectionProvider`의 훅으로 연결을 쓴다.

**Tech Stack:** React 19, TypeScript, Vitest(jsdom, fake timers), `@stomp/stompjs` 7.5, `zustand` 5.1(이슈 #18 지정).

**Spec:** `docs/superpowers/specs/2026-12-10-game-play-slice-design.md`. 서버 계약은 백엔드 README "실시간 연결", "빠른 대전 매칭", "친선전 방"과 `docs/game-board.md`. 이 PR은 5개 중 첫 번째이고, 이어지는 PR(말판, 게임 화면, 로비, 결과)은 이 PR이 머지된 뒤 각자 계획을 쓴다.

## Global Constraints

- 접속 순서: **구독이 끝난 뒤에** 보낸다. 판에 들어갈 때는 사용자 큐·판 토픽 구독 → `sync` 전송 → 스냅샷의 `seq`보다 큰 `ACTION`만 적용 → `seq`가 건너뛰면 적용을 멈추고 `sync`. 몇 초 안에 스냅샷이 없으면 `sync`를 다시 보낸다.
- 연결할 때마다(재연결 포함) **새 Access 토큰**을 쓴다. 토큰은 `CONNECT`의 `Authorization: Bearer <토큰>` 헤더. 주소에 붙이지 않는다.
- ERROR 프레임은 연결을 닫고 여러 번 유실된 적이 있다(백엔드 #82). **소켓이 닫힌 것 자체**로 끊김을 감지한다.
- `EMOTED`·`PRESENCE`에는 `seq`가 없다. 받는 대로 반영하고 `seq` 판단에 쓰지 않는다.
- 요청 본문: `throw` `{"seq":N}`, `move` `{"seq":N,"result":"GAE","pieceId":2}`, `emote` `{"emote":"GG"}`, `sync`는 본문 없음. 주소 `/app/games/{id}/throw|move|emote|sync`.
- 구독 주소: `/user/queue/match`, `/user/queue/errors`, `/user/queue/snapshot`, `/topic/games/{id}`. 웹소켓 주소는 `ws(s)://<API 서버>/ws`(순정 웹소켓, SockJS 없음).
- 서버가 정한 `turn`을 그대로 믿는다. **예외 하나**: `TURN_CHANGED`에는 `turn`이 없고 엔진이 새 차례를 `Turn.start()`(`pending: [], throwsLeft: 1, bonusThrows: 0`)로 시작하므로, 그 값으로 맞춘다. `GAME_OVER`는 `{pending: [], throwsLeft: 0, bonusThrows: 0}`.
- 서버 통신은 `@/shared/api`, 환경변수는 `@/shared/config/env`로만. 새 의존성은 `@stomp/stompjs`, `zustand`뿐.
- 커밋 메시지는 한국어 `feat: ... (#18)` 형식이고 **`Co-Authored-By` 줄을 넣지 않는다**(사용자 규칙). 커밋 전에 `npm run format`, 그다음 `npm run lint && npm run typecheck`를 통과시킨다.
- 이 PR로 #18의 네 항목(연결, 스토어, 재연결과 `seq` 동기화, 오류 토스트)이 모두 끝나므로 PR 본문에 `Closes #18`.

## Review Focus

각 줄의 테스트는 맨 아래 괄호의 작업이 가진다.

1. 재접속 뒤 이미 본 `seq` 이하의 `ACTION`이 다시 오거나 번호가 건너뛴 `ACTION`이 오는 경우: 화면이 되돌아가거나 멈추지 않고 서버 기준으로 맞춘다. (Task 2, 5)
2. 같은 요청을 두 번 누르는 경우, 그리고 방송도 오류도 안 오는 경우: 한 번만 나가고, 5초 뒤에는 잠금이 풀리고 `sync`한다. (Task 5)
3. ERROR 프레임 없이 소켓만 조용히 닫히는 경우: 재연결한다. (Task 5)
4. 토큰이 만료돼 가거나 서버가 토큰을 거절하는 경우: 재연결은 새 토큰을 쓰고, 새 토큰으로도 거절되면 무한 반복하지 않고 멈춘다. (Task 4, 5)
5. 개발 모드의 이중 마운트(잡았다 놓고 바로 다시 잡기)와 로그아웃: 연결이 둘 생기지 않고, 로그아웃하면 닫고 상태를 비운다. (Task 5, 6)

---

### Task 1: 브랜치·의존성·서버 메시지 형식

**Files:**
- Create: `src/features/game/protocol.ts`, `src/features/game/protocol.test.ts`
- Modify: `package.json`, `package-lock.json`
- Commit with it: `docs/superpowers/specs/2026-12-10-game-play-slice-design.md`, 이 계획 파일

**Interfaces:**
- Produces (모두 `protocol.ts`에서 export):
  - `type YutResult = 'DO'|'GAE'|'GEOL'|'YUT'|'MO'|'BACK_DO'`, `type PieceStateName = 'WAITING'|'ON_BOARD'|'FINISHED'`, `type EndReason = 'COMPLETED'|'IDLE_FORFEIT'|'ABSENT_FORFEIT'`, `type EmoteCode = 'GOOD_LUCK'|'NICE'|'WOW'|'OOPS'|'THANKS'|'SORRY'|'CHEER'|'GG'`, `type GameMode = 'QUICK'|'FRIENDLY'`
  - `interface TurnInfo { pending: YutResult[]; throwsLeft: number; bonusThrows: number }`, `interface PieceInfo { id: number; state: PieceStateName; node: number | null }`, `interface MoveStep { pieceIds: number[]; result: YutResult; from: number; path: number[]; to: number | null; finished: boolean; returnedToWaiting: boolean; stackedWith: number[] }`
  - `type GameEventMessage` = 판별 합집합(`type` 필드): `THROWN {seat,result,turn}`, `MOVED {seat,step,turn}`, `CAPTURED {seat,capturedSeat,pieceIds,node}`, `GRADE_UP {seat,finishedCount,grade,graduated}`, `TURN_CHANGED {seat}`, `GAME_OVER {winnerSeat,reason}`
  - `interface ActionMessage { type:'ACTION'; gameId; seq; deadline: number|null; serverTime; auto; events: GameEventMessage[] }`, `SnapshotMessage { type:'SNAPSHOT'; gameId; seq; serverTime; mySeat; currentSeat; winnerSeat: number|null; endReason: EndReason|null; turn: TurnInfo; deadline: number|null; sides: PieceInfo[][]; connected: boolean[] }`, `PresenceMessage { type:'PRESENCE'; gameId; seat; connected; graceDeadline: number|null }`, `EmotedMessage { type:'EMOTED'; gameId; seat; emote: EmoteCode }`, `ErrorMessage { type:'ERROR'; gameId: string|null; action: string; error: { code: string; message: string } }`, `MatchFoundMessage { type:'MATCH_FOUND'; gameId; mySeat; firstSeat; mode: GameMode; opponent: Opponent }`, `Opponent { nickname; university: { id; name; shortName; primaryColor; symbolUrl: string|null }; mascot: { name; imageUrl; pieceSpriteUrl }|null }`
  - `type GameBroadcast = ActionMessage | PresenceMessage | EmotedMessage`
  - `parseGameBroadcast(body: string): GameBroadcast | null`, `parseSnapshot(body: string): SnapshotMessage | null`, `parseErrorMessage(body: string): ErrorMessage | null`, `parseMatchFound(body: string): MatchFoundMessage | null` — 깨진 JSON이거나 `type`이 다르면 `null`(던지지 않는다).

- [ ] **Step 1: 브랜치와 문서 커밋.** `git switch -c feat/game-realtime`, 설계 문서와 이 계획을 `docs: 게임 화면 첫 조각 설계와 실시간 연결 계획 (#18)`로 커밋.
- [ ] **Step 2: 의존성.** `npm install @stomp/stompjs zustand`. `package.json`에 `^7.5.0`, `^5.1.0` 이상이 들어갔는지 확인.
- [ ] **Step 3: 실패하는 테스트 `protocol.test.ts`.** 서버 README의 JSON 예시를 그대로 쓴다.
  - `parseGameBroadcast`: 'ACTION 메시지를 읽는다'(README 예시의 `MOVED`+`TURN_CHANGED` 포함, `events[0].step.path`가 `[1]`), 'PRESENCE·EMOTED를 읽는다', '깨진 JSON이면 null', '모르는 type이면 null', 'SNAPSHOT은 방송으로 읽지 않는다(null)'.
  - `parseSnapshot`: README 예시를 읽고 `sides[0][0]`이 `{id:0,state:'ON_BOARD',node:7}`, `parseErrorMessage`('NOT_YOUR_TURN' 코드와 message), `parseMatchFound`(`mascot: null`, `symbolUrl: null` 허용).
- [ ] **Step 4: 실행해 실패 확인.** `npx vitest run src/features/game/protocol.test.ts` → FAIL(모듈 없음).
- [ ] **Step 5: `protocol.ts` 구현.** 위 타입과 파서. 파서는 `JSON.parse`를 `try`로 감싸고 `type` 문자열과 꼭 필요한 필드(`gameId` 문자열, `seq` 숫자 등)만 확인한다(모든 필드를 검증하는 스키마 라이브러리는 쓰지 않는다).
- [ ] **Step 6: 통과 확인.** 같은 명령 → PASS.
- [ ] **Step 7: 커밋.** `feat: 게임 실시간 메시지 형식과 파서, 의존성 추가 (#18)`

### Task 2: 상태를 만드는 순수 함수 (reducer)

**Files:**
- Create: `src/features/game/reducer.ts`, `src/features/game/reducer.test.ts`

**Interfaces:**
- Consumes: Task 1의 타입.
- Produces:
  - `interface GameState { gameId: string; phase: 'syncing'|'playing'|'over'; seq: number; mySeat: number|null; currentSeat: number|null; turn: TurnInfo; deadline: number|null; clockOffset: number; sides: PieceInfo[][]; winnerSeat: number|null; endReason: EndReason|null; connected: boolean[]; graceDeadlines: (number|null)[]; lastAction: { seq: number; auto: boolean; events: GameEventMessage[] } | null; lastEmote: { seat: number; emote: EmoteCode; receivedAt: number } | null }`
  - `initialGameState(gameId: string): GameState` — `phase: 'syncing'`, `seq: -1`, `sides: []`, `turn: {pending: [], throwsLeft: 0, bonusThrows: 0}`, `connected: [false,false]`, `graceDeadlines: [null,null]`.
  - `applyMessage(state: GameState, message: GameBroadcast | SnapshotMessage, receivedAt: number): { state: GameState; needsSync: boolean }`
  - `remainingMs(state: GameState, now: number): number | null` — `deadline`이 없으면 null, 있으면 `max(0, deadline - (now + clockOffset))`. `clockOffset`은 `serverTime - receivedAt`.
  - `finishedCount(state, seat): number`, `gradeOf(state, seat): number` (`min(finishedCount+1, 4)`).

규칙(테스트가 이 표 그대로 검증한다): 다른 `gameId`의 메시지는 상태를 바꾸지 않는다 / `SNAPSHOT`: `seq`가 현재 `seq`보다 작으면 무시, 아니면 통째로 교체(`phase`는 `winnerSeat`가 있으면 `over`, 아니면 `playing`, `graceDeadlines`는 `[null,null]`, `lastAction`·`lastEmote`는 유지) / `ACTION`: `syncing`이면 버림(needsSync false), `seq <= state.seq`면 무시(false), `seq === state.seq+1`이면 이벤트를 순서대로 적용, 그보다 크면 적용하지 않고 `needsSync: true` / 이벤트: `THROWN`→`turn`, `MOVED`→`pieceIds`의 말을 `finished`면 `FINISHED/null`, `returnedToWaiting`이면 `WAITING/null`, 아니면 `ON_BOARD/to`로 + `turn`, `CAPTURED`→`capturedSeat`의 `pieceIds`를 `WAITING/null`, `GRADE_UP`→상태 변화 없음(`lastAction`에만 남는다), `TURN_CHANGED`→`currentSeat`와 새 `turn`(`pending: [], throwsLeft: 1, bonusThrows: 0`), `GAME_OVER`→`winnerSeat`, `endReason`, `phase: 'over'`, `turn`을 `{[],0,0}`로 / 적용한 `ACTION`은 `deadline`·`clockOffset`·`seq`·`lastAction`도 갱신 / `PRESENCE`: `syncing`이 아니면 `connected[seat]`·`graceDeadlines[seat]` 갱신 / `EMOTED`: 어느 단계든 `lastEmote` 갱신.

- [ ] **Step 1: 실패하는 테스트.** 시나리오는 헬퍼 `snapshot(overrides)`·`action(seq, events)`로 만든다. 이름과 단언:
  - '스냅샷 전의 ACTION은 버린다' → `state` 그대로, `needsSync` false.
  - '스냅샷이 오면 그 seq로 교체하고 playing이 된다'.
  - '끝난 판의 스냅샷은 over이고 winnerSeat가 있다'.
  - '더 오래된 스냅샷은 무시한다'(스냅샷 seq 5 뒤에 seq 3 스냅샷).
  - '다음 번호의 ACTION을 적용한다'(MOVED로 말 0이 칸 1이 되고 `seq`가 6).
  - '이미 본 번호의 ACTION은 무시한다(재접속 뒤 중복)' → 같은 입력, `needsSync` false.
  - '번호가 건너뛰면 적용하지 않고 needsSync를 켠다'(5 다음에 7).
  - '날기는 FINISHED, 빽도로 대기 복귀는 WAITING이 된다'.
  - '잡기는 상대 말을 WAITING으로 돌린다'(MOVED+CAPTURED가 한 ACTION).
  - '업힌 말은 함께 움직인다'(`pieceIds [0,1]`).
  - 'TURN_CHANGED는 새 차례를 던지기 한 번으로 시작한다'(`currentSeat`, `turn` `{[],1,0}`).
  - 'GAME_OVER는 over로 만들고 마감을 지운다'(`deadline` null, `endReason` 'IDLE_FORFEIT').
  - 'deadline과 서버 시계 차이를 반영해 남은 시간을 계산한다'(`serverTime`이 클라이언트 `receivedAt`보다 2000 앞서고 `deadline = serverTime + 20000`이면 `remainingMs(state, receivedAt)`가 20000).
  - 'PRESENCE는 연결 끊김과 기권 마감을 기록한다', 'EMOTED는 seq와 상관없이 기록한다'.
  - '학년은 날아간 말 수에 1을 더하고 4에서 멈춘다'(`gradeOf`가 0·1·3·4마리에 대해 1·2·4·4).
- [ ] **Step 2: 실행해 실패 확인.** `npx vitest run src/features/game/reducer.test.ts` → FAIL.
- [ ] **Step 3: `reducer.ts` 구현.** 상태는 불변으로 새 객체를 돌려준다(`structuredClone` 또는 전개). 내부에서 시계(`Date.now`)를 쓰지 않는다.
- [ ] **Step 4: 통과 확인.** 같은 명령 → PASS.
- [ ] **Step 5: 커밋.** `feat: 게임 메시지를 상태로 바꾸는 규칙(seq 처리) (#18)`

### Task 3: 스토어

**Files:**
- Create: `src/features/game/gameStore.ts`, `src/features/game/gameStore.test.ts`

**Interfaces:**
- Consumes: `GameState`, `initialGameState`, `applyMessage`(Task 2), `MatchFoundMessage`(Task 1).
- Produces:
  - `type ConnectionStatus = 'idle'|'connecting'|'connected'|'reconnecting'|'closed'`
  - `interface GameStoreState { connection: ConnectionStatus; closedReason: string|null; game: GameState|null; awaiting: 'THROW'|'MOVE'|null; gameError: 'GAME_NOT_FOUND'|'NOT_GAME_PLAYER'|null; syncFailed: boolean; matchFound: MatchFoundMessage|null; setConnection(status: ConnectionStatus, reason?: string): void; joinGame(gameId: string): void; leaveGame(): void; receive(message: GameBroadcast | SnapshotMessage, receivedAt: number): boolean; setAwaiting(a: 'THROW'|'MOVE'|null): void; setGameError(code: 'GAME_NOT_FOUND'|'NOT_GAME_PLAYER'|null): void; setSyncFailed(failed: boolean): void; setMatchFound(m: MatchFoundMessage|null): void; reset(): void }`
  - `createGameStore()`(`zustand/vanilla`의 `createStore`), `type GameStore = ReturnType<typeof createGameStore>`, 싱글턴 `gameStore`, 훅 `useGameStore<T>(selector: (s: GameStoreState) => T): T`(`zustand`의 `useStore`).
  - `receive`는 `applyMessage`의 `needsSync`를 돌려주고, 방송이 적용되면(번호가 하나 늘면) `awaiting`을 `null`로 만든다. `ERROR`로 풀리는 것은 Task 5가 한다.

- [ ] **Step 1: 실패하는 테스트.** 'joinGame은 syncing 상태의 판을 만든다', 'receive는 스냅샷을 판에 적용한다', 'receive는 다른 판의 메시지를 무시한다', '적용된 ACTION이 잠금(awaiting)을 푼다', '건너뜀이면 true를 돌려준다', 'leaveGame은 판과 잠금과 gameError를 비운다', 'reset은 모든 값을 처음으로 돌린다'. 각 테스트는 `createGameStore()`로 새 스토어를 만든다.
- [ ] **Step 2: 실행해 실패 확인.** `npx vitest run src/features/game/gameStore.test.ts` → FAIL.
- [ ] **Step 3: `gameStore.ts` 구현.**
- [ ] **Step 4: 통과 확인.**
- [ ] **Step 5: 커밋.** `feat: 게임 상태 스토어 (#18)`

### Task 4: 전송 계층과 토큰

**Files:**
- Create: `src/features/game/transport.ts`(타입만), `src/features/game/stompTransport.ts`, `src/features/game/token.ts`, `src/features/game/token.test.ts`, `src/features/game/stompTransport.test.ts`

**Interfaces:**
- Produces (`transport.ts`):
  - `interface TransportHandlers { onConnected(): void; onClosed(info: { errorCode: string | null }): void }` — `onClosed`는 한 번의 연결 시도당 **최대 한 번**, 의도한 `close()`에서는 부르지 않는다.
  - `interface Transport { open(token: string, handlers: TransportHandlers): void; subscribe(destination: string, onBody: (body: string) => void): () => void; publish(destination: string, body?: string): void; close(): void }`
- Produces (`stompTransport.ts`): `createStompTransport(): Transport`, `toWebSocketUrl(apiBaseUrl: string): string` (`http`→`ws`, `https`→`wss`, 끝에 `/ws`).
- Produces (`token.ts`): `freshAccessToken(forceRefresh: boolean): Promise<string | null>` — 세션에 토큰이 없으면 null. `forceRefresh`이거나 토큰의 `exp`가 60초 안(또는 읽을 수 없음)이면 `api.restoreSession()`을 불러 새 토큰을 받고, 복원이 `null`이면 null. 그 밖에는 지금 토큰.

- [ ] **Step 1: 실패하는 테스트.**
  - `token.test.ts`: '만료가 넉넉하면 지금 토큰을 쓴다', '만료가 60초 안이면 재발급한 토큰을 쓴다', 'forceRefresh면 항상 재발급한다', '토큰이 없으면 null', '재발급이 null이면 null'. 가짜 JWT는 `header.payload.sig`에서 payload만 base64url로 만든 `{exp}`. `api.restoreSession`과 `api.session`은 `vi.spyOn`.
  - `stompTransport.test.ts`: 'toWebSocketUrl은 http를 ws로, https를 wss로 바꾸고 /ws를 붙인다'(끝 슬래시 없는 입력). 실제 소켓은 열지 않는다(실서버 확인은 Task 7).
- [ ] **Step 2: 실행해 실패 확인.** `npx vitest run src/features/game/token.test.ts src/features/game/stompTransport.test.ts` → FAIL.
- [ ] **Step 3: 구현.** `createStompTransport`: `open`마다 새 `Client`를 만든다(`brokerURL: toWebSocketUrl(env.apiBaseUrl)`, `connectHeaders: { Authorization: 'Bearer ' + token }`, `reconnectDelay: 0`(재연결은 연결 관리자가 한다), 하트비트 10000/10000). `onConnect`→`onConnected`. `onStompError(frame)`는 `frame.headers.message`를 기억하고, `onWebSocketClose`에서 `onClosed({errorCode: 기억한 값 또는 null})`를 한 번만 부른다. `subscribe`는 `client.subscribe`의 `unsubscribe`를 돌려준다. `close()`는 `onClosed` 없이 `deactivate`한다.
- [ ] **Step 4: 통과 확인.** 같은 명령 → PASS.
- [ ] **Step 5: 커밋.** `feat: STOMP 전송 계층과 연결용 토큰 (#18)`

### Task 5: 연결 관리자

**Files:**
- Create: `src/features/game/connection.ts`, `src/features/game/connection.test.ts`, `src/features/game/testing/fakeTransport.ts`

**Interfaces:**
- Consumes: `Transport`(Task 4), `GameStore`(Task 3), 파서(Task 1).
- Produces (`connection.ts`):
  - 상수: `RECONNECT_BASE_MS = 1000`, `RECONNECT_MAX_MS = 30000`, `SYNC_RETRY_MS = 3000`, `SYNC_MAX_TRIES = 5`, `AWAIT_TIMEOUT_MS = 5000`, `IDLE_CLOSE_MS = 1000`.
  - `interface GameConnectionOptions { createTransport: () => Transport; getToken: (forceRefresh: boolean) => Promise<string | null>; store: GameStore; notify: (message: string, tone: 'info' | 'error') => void; session: { getAuth(): unknown; subscribe(listener: () => void): () => void }; now?: () => number }`
  - `interface GameConnection { retain(): () => void; joinGame(gameId: string): () => void; sendThrow(): boolean; sendMove(result: YutResult, pieceId: number): boolean; sendEmote(emote: EmoteCode): boolean; requestSync(): void; dispose(): void }` — `retain`/`joinGame`이 돌려주는 함수는 놓기(여러 번 불러도 한 번만 센다).
  - `createGameConnection(options: GameConnectionOptions): GameConnection`
- Produces (`testing/fakeTransport.ts`, 테스트 전용): `class FakeTransport implements Transport`: `opens: string[]`(받은 토큰들), `subscriptions: string[]`, `published: { destination: string; body?: string }[]`, `closed: boolean`, 도우미 `connected()`, `closedBy(errorCode?: string | null)`, `deliver(destination: string, body: object)`. 한 `createTransport` 호출마다 새 인스턴스를 만들고 모두 `instances`에 쌓는 `fakeTransportFactory()`도 내보낸다.

동작(각 항목이 테스트 하나):

1. `retain` → `getToken(false)` → 전송 계층 `open(token)` → 상태 `connecting` → 연결되면 `connected`이고 `/user/queue/match`, `/user/queue/errors`, `/user/queue/snapshot`을 **이 순서로** 구독한다.
2. 연결된 뒤 `joinGame(id)`: 스토어 `joinGame`, `/topic/games/{id}` 구독 **다음에** `/app/games/{id}/sync` 전송. 연결 전에 `joinGame`하면 연결 직후 같은 순서로 한다. 놓기: 토픽 구독 해제 + 스토어 `leaveGame`.
3. 방송: `ACTION`이 순서대로 오면 상태가 바뀌고 `sync`는 나가지 않는다. 번호가 건너뛰면 `sync`를 **한 번** 보내고, 스냅샷이 올 때까지 그 뒤의 건너뜀 메시지로는 더 보내지 않는다.
4. 스냅샷이 `SYNC_RETRY_MS` 안에 없으면 `sync`를 다시 보내고, `SYNC_MAX_TRIES`번째까지 반복한다. 그 뒤에는 `store.setSyncFailed(true)`와 `notify('게임 상태를 불러오지 못했어요. 새로고침해 주세요.', 'error')`. 스냅샷이 오면 재시도를 멈추고 `syncFailed`를 false로 한다.
5. 소켓이 ERROR 프레임 없이 닫히면(`closedBy(null)`) 상태는 `reconnecting`, `RECONNECT_BASE_MS` 뒤 재연결을 시도한다. 연달아 실패하면 간격이 2배씩(1000, 2000, 4000, …)이고 `RECONNECT_MAX_MS`에서 멈춘다. 연결에 성공하면 간격이 처음으로 돌아간다. **재연결마다 `getToken`을 다시 부르고**, 사용자 큐 구독을 복구하고, 판에 들어가 있으면 판 토픽을 구독한 뒤 `sync`한다.
6. 닫힌 이유가 `UNAUTHORIZED`면 다음 시도는 `getToken(true)`로 새 토큰을 받는다. **연달아** 두 번 `UNAUTHORIZED`면 멈춘다(`closed`, 이유 `UNAUTHORIZED`). `VERIFICATION_REQUIRED`·`ACCOUNT_SUSPENDED`·`FORBIDDEN`이면 바로 멈춘다(재시도 없음, 이유는 그 코드). `getToken`이 null이면 멈춘다(이유 `NO_SESSION`). 멈춘 뒤 `retain`을 다시 부르면 처음부터 다시 시도한다.
7. `/user/queue/errors`: 일반 오류(`NOT_YOUR_TURN` 등)는 `notify(error.message, 'error')`하고 `awaiting`을 푼다. `GAME_STATE_STALE`·`GAME_BUSY`는 알리지 않고 `awaiting`을 풀고 `sync`한다. `GAME_NOT_FOUND`·`NOT_GAME_PLAYER`는 `store.setGameError(code)`와 알림. 모르는 형식은 무시한다.
8. `sendThrow`: 연결됨·판 있음·`phase === 'playing'`·`awaiting === null`일 때만 `{"seq":<현재 seq>}`를 `/app/games/{id}/throw`로 보내고 `awaiting = 'THROW'`, true. 아니면 아무것도 보내지 않고 false. `sendMove`는 같은 조건에 본문 `{"seq":N,"result":R,"pieceId":P}`, `awaiting = 'MOVE'`. `sendEmote`는 `awaiting`과 무관하게 `{"emote":E}`를 `/app/games/{id}/emote`로 보낸다(연결됨·판 있음일 때). `awaiting`은 적용된 `ACTION`(스토어가 풂), 오류, 또는 `AWAIT_TIMEOUT_MS` 뒤에 풀리고, 시간 초과로 풀릴 때는 `sync`도 한다.
9. `MATCH_FOUND`는 `store.setMatchFound`로 담는다.
10. `retain`을 모두 놓으면 `IDLE_CLOSE_MS` 뒤에 전송 계층을 `close()`하고 상태가 `idle`이다. 그 안에 다시 `retain`하면 닫지 않고 연결도 새로 만들지 않는다(개발 모드 이중 마운트).
11. `session.getAuth()`가 null이 되면(`subscribe` 알림) 연결을 닫고 `store.reset()`한다.
12. 깨진 JSON·모르는 `type`은 상태를 바꾸지 않고 오류도 던지지 않는다.

- [ ] **Step 1: `FakeTransport`와 실패하는 테스트.** 위 동작 번호별로 `describe`를 나누고 `vi.useFakeTimers()`를 쓴다. 비동기 `getToken`은 `await vi.advanceTimersByTimeAsync(0)`로 흘려보낸다. 재연결 간격 테스트는 `getToken` 호출 횟수와 `instances.length`로 단언한다.
- [ ] **Step 2: 실행해 실패 확인.** `npx vitest run src/features/game/connection.test.ts` → FAIL(모듈 없음).
- [ ] **Step 3: `connection.ts` 구현.** 한 연결 시도 안에서만 유효한 상태(`transport`, 구독 해제 함수들)를 시도마다 새로 만들고, 닫힌 전송 계층이 늦게 부르는 콜백은 시도 번호로 걸러 무시한다. 판 방송은 `/topic/games/{id}`에서 `parseGameBroadcast`, 스냅샷은 `parseSnapshot`, 오류는 `parseErrorMessage`, 매칭은 `parseMatchFound`로 읽는다. 수신 시각은 `options.now ?? Date.now`.
- [ ] **Step 4: 통과 확인.** 같은 명령 → PASS. 이어서 `npm test` 전체.
- [ ] **Step 5: 커밋.** `feat: STOMP 연결 관리(재연결, seq 동기화, 요청 잠금) (#18)`

### Task 6: 앱에 연결하기

**Files:**
- Create: `src/features/game/ConnectionProvider.tsx`, `src/features/game/connectionContext.ts`, `src/features/game/hooks.ts`, `src/features/game/hooks.test.tsx`
- Modify: `src/app/RootLayout.tsx`, `README.md`

**Interfaces:**
- Consumes: `createGameConnection`, `createStompTransport`, `freshAccessToken`, `gameStore`, `useToast`, `api.session`.
- Produces:
  - `ConnectionProvider({ children })`: `useToast`로 `notify`를 잇고 연결 하나를 만들어(`useState` 초기화) 컨텍스트에 둔다. 언마운트하면 `dispose()`. `createTransport`, `getToken`을 바꿔 끼울 수 있게 선택 props `connectionOptions?`를 받는다(테스트용).
  - `useGameConnection(): GameConnection`
  - `useRealtime(): void` — 마운트에서 `retain()`, 정리에서 놓기.
  - `useGame(gameId: string): void` — `useRealtime()` + `joinGame(gameId)`, 정리에서 놓기.

- [ ] **Step 1: 실패하는 테스트 `hooks.test.tsx`.** `ConnectionProvider`에 가짜 전송 계층을 넣고 `ToastProvider`로 감싼다. 'useRealtime을 쓰는 화면이 마운트되면 연결하고 사라지면 닫는다', 'useGame은 판 토픽을 구독하고 sync한다', '개발 모드처럼 StrictMode로 감싸도 연결은 하나다', '서버 오류 알림이 토스트로 보인다'(`/user/queue/errors`에 `NOT_YOUR_TURN` 전달 → 화면에 message 텍스트).
- [ ] **Step 2: 실행해 실패 확인.** `npx vitest run src/features/game/hooks.test.tsx` → FAIL.
- [ ] **Step 3: 구현.** `RootLayout`에서 `ToastProvider` 안쪽에 `ConnectionProvider`를 둔다(`AuthProvider`에는 기대지 않는다: 토큰은 `api.session`에서 온다). 기존 `rootLayout.test.tsx`가 그대로 통과해야 한다.
- [ ] **Step 4: 문서.** README의 폴더 구조에 `features/game`(실시간 연결·게임 상태)을, "서버 통신" 아래에 "## 게임 실시간 연결" 절을 더한다: 접속 순서, 재연결 정책(간격, 새 토큰, `UNAUTHORIZED` 두 번이면 멈춤), `seq` 규칙과 `TURN_CHANGED`의 예외, 화면이 쓰는 훅(`useRealtime`, `useGame`)과 스토어 선택자.
- [ ] **Step 5: 통과 확인.** `npm run check` → 전부 PASS.
- [ ] **Step 6: 커밋.** `feat: 앱에 실시간 연결 훅과 문서 (#18)`

### Task 7: 실서버 확인 (커밋하지 않는다)

실제 `@stomp/stompjs` 전송 계층은 앞 작업에서 가짜로만 검증됐으므로, 실제 백엔드에 한 번 붙여 본다. 이 작업의 산출물은 커밋하지 않고(임시 테스트 파일은 지운다), 결과를 PR 본문에 적는다.

- [ ] **Step 1: 백엔드 준비.** 작업 방식 메모(`ubnori-workflow.md`)의 임시 DB 절차대로 포트 8089, 임시 DB `ubnori_verify`, Redis db 5로 띄운다(`ubnori` 계정에 `GRANT ALL ON ubnori_verify.*` 필요). 임시 `launch.json` 항목을 쓰고 끝나면 되돌린다.
- [ ] **Step 2: 확인 스크립트.** 스크래치패드의 `verify-rank.mjs`가 하는 방식(회원 가입 → 로그인 → SQL로 ACTIVE 승인)으로 두 계정을 만든다. 임시 vitest 파일(`src/features/game/realServer.manual.test.ts`, `// @vitest-environment node`, 환경변수 `UBNORI_REAL=1`일 때만 실행)에서 **진짜 `createStompTransport` + `createGameConnection`**으로: ① 연결되고 세 사용자 큐를 구독한다, ② 두 계정이 친선전 방(`POST /api/rooms`, `/join`)으로 판을 만들고 `MATCH_FOUND`가 `store.matchFound`에 담긴다, ③ `joinGame(gameId)`로 스냅샷을 받아 `phase === 'playing'`이 된다, ④ `sendThrow()` 뒤 `ACTION`이 오고 `seq`가 1 늘어난다(차례인 쪽이 던진다), ⑤ 판이 진행 중일 때 **백엔드 서버를 멈췄다가 다시 띄우면**(소켓이 ERROR 프레임 없이 끊긴다. 판 상태는 Redis에 남는다) `reconnecting`을 거쳐 다시 `connected`가 되고 `sync`로 같은 `seq`의 스냅샷을 받는다. ⑤가 어려우면 ④까지 확인하고 못 본 것으로 PR 본문에 적는다.
- [ ] **Step 3: 정리.** 서버를 멈추고 임시 DB를 REVOKE·DROP, Redis db 5를 비우고, `launch.json`을 되돌리고, 개발용 컨테이너(`ubnori-mysql`, `ubnori-redis`, `ubnori-s3`)를 멈추고, 임시 테스트 파일을 지운다. `git status`가 깨끗한지 확인.
- [ ] **Step 4: PR.** `gh pr create`: 본문은 한국어, `Closes #18`, 담당자 dongyuppen, "설계 선택 (검토 부탁)"에 이 계획의 판단(전송 계층 분리, `TURN_CHANGED` 예외, 재연결 정책, 요청 잠금 5초)과 확인한 것·못 본 것을 적는다. `Co-Authored-By`와 "Generated with Claude Code" 줄은 넣지 않는다(사용자 규칙).
