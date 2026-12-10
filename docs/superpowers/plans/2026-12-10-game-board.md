# 말판 SVG와 말 표시 (PR 2/5, 프런트 #14) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 서버가 주는 말 상태(`sides`)를 29칸 윷판 위에 그린다. 말은 학교 심볼(없으면 학교 색 와펜)로, 같은 칸의 같은 편 말은 하나로 겹쳐 개수와 함께, 입학 대기·졸업한 말은 판 옆 대기석에 센다. 눌러서 고르는 동작은 #16에서 더한다.

**Architecture:** 칸 좌표·길 표(`nodes.ts`), 말 상태를 칸별 묶음으로 바꾸는 순수 함수(`stacks.ts`), 말 하나를 그리는 SVG 조각(`PieceMarker`), 대기석(`PieceTray`), 이것들을 조립하는 `BoardView`. 모두 props만 받고 스토어·연결을 모른다(게임 화면 PR에서 스토어와 이어 붙인다).

**Tech Stack:** React 19, TypeScript, 순수 SVG(PixiJS 아님), Vitest + Testing Library(jsdom).

**Spec:** `docs/superpowers/specs/2026-12-10-game-play-slice-design.md`의 "말판 (#14 기본)". 칸 번호와 길은 백엔드 `docs/game-board.md`가 기준이다(렌더링은 그리기만 하고 규칙을 판정하지 않는다). 이 PR은 5개 중 두 번째이고, 앞 PR(#18 연결·상태)은 머지됐다.

## Global Constraints

- 칸은 0~28의 29개다. 0=참먹이(출발·도착), 1~19=바깥 테두리(반시계), 5=모(첫 모서리), 10=뒷모(둘째 모서리), 15=셋째 모서리, 20·21·23·24=지름길 D1 안쪽, 25·26·27·28=지름길 D2 안쪽, 22=방(중앙). 말이 **머무는** 칸은 1~28이다(`ON_BOARD`의 `node`). 입학 대기(`WAITING`)·졸업(`FINISHED`)은 판 위에 없다.
- 길(이웃한 칸): 바깥 0→1→…→19→0, D1 `5→20→21→22→23→24→15`, D2 `10→25→26→22→27→28→0`.
- 좌표는 `viewBox="0 0 400 400"` 한 장에 정의하고 화면 폭에 맞춰 줄인다. 네 모서리는 (370,370)=0, (370,30)=5, (30,30)=10, (30,370)=15. 바깥 칸 간격은 68, 대각선은 4칸 구간을 3등분해 칸을 놓는다(방 22는 (200,200)). 가장 가까운 두 칸의 거리는 약 57.8이어야 한다(말 반지름 24 + 눌리는 영역 28이 겹치지 않게).
- 말은 서버가 준 `PieceInfo[][]`(자리별 4개)를 그대로 그린다. 규칙을 계산하지 않는다(잡기·업기는 서버가 이미 `node`에 반영해서 보낸다).
- 편 구분은 색만으로 하지 않는다: 내 말은 금색 실선 고리, 상대 말은 남색 점선 고리.
- 학교 심볼은 원으로 자르면 잘리므로(`university.css` 주석) 흰 바탕 안에 통째로 놓는다. 심볼 주소는 API 서버 기준이라 `env.apiBaseUrl`을 앞에 붙인다. 심볼이 없거나 못 불러오면 학교 색 와펜(첫 글자). 학교 정보가 없으면 남색 와펜 `?`.
- 색·간격은 `tokens.css` 토큰만(학교 색은 인라인 스타일). 클래스는 `ub-` 접두사. 접근성: 판은 `role="group"` + 이름, 말 묶음은 `role="img"` + 이름(어느 칸, 몇 개, 누구 말).
- 이 PR에는 화면(라우트)이 없다. 눈으로 보는 확인은 커밋하지 않는 임시 페이지로 한다(Task 6).
- 커밋 메시지는 한국어 `feat: ... (#14)` 형식이고 **`Co-Authored-By` 줄을 넣지 않는다**(사용자 규칙). 커밋 전에 `npm run format`, 그다음 `npm run lint && npm run typecheck`를 통과시킨다.
- 이 PR로 #14의 세 항목(PixiJS/SVG 결정, 노드 좌표·모서리·방 강조, 모바일 크기 대응)이 모두 끝나므로 PR 본문에 `Closes #14`. PixiJS 대신 SVG로 한 결정과 이유는 README에 한 줄로 남긴다.

## Review Focus

각 줄의 테스트는 맨 아래 괄호의 작업이 가진다.

1. 같은 칸에 같은 편 말이 여럿(업힘): 하나로 그려지고 개수가 보이며, 말 id 순서와 상관없이 같은 묶음이다. (Task 2, 5)
2. 입학 대기·졸업한 말: 판 위에는 그려지지 않고 대기석 숫자에만 센다. 네 말이 모두 졸업이어도 깨지지 않는다. (Task 2, 4, 5)
3. 심볼 그림을 못 불러오거나(onError), 심볼이 없거나, 학교 색이 잘못된 형식·너무 밝은 색·흰색: 와펜으로 바뀌고 글자가 읽힌다. (Task 3)
4. 데이터가 덜 온 경우: `sides`가 비어 있음(스냅샷 전), 학교 정보가 없음, `ON_BOARD`인데 `node`가 null이거나 1~28 밖: 오류 없이 그 말만 건너뛰고 나머지는 그린다. (Task 2, 5)
5. 320px 폭·글꼴 확대: 가로 스크롤이 생기지 않고, 칸이 겹치지 않으며(좌표 거리 검사), 편이 색 없이도 구분된다. (Task 1, 3, 5)

---

### Task 1: 칸 좌표와 길 표

**Files:**
- Create: `src/features/game/board/nodes.ts`
- Test: `src/features/game/board/nodes.test.ts`

**Interfaces:**
- Produces:
  - `BOARD_SIZE = 400`
  - `type NodeKind = 'start' | 'corner' | 'room' | 'diagonal' | 'edge'`
  - `interface BoardNode { id: number; x: number; y: number; kind: NodeKind }`
  - `NODES: readonly BoardNode[]` (배열 위치 = `id`, 0~28)
  - `LINKS: readonly (readonly [number, number])[]` (이웃한 두 칸. 그림의 선을 긋는 데 쓴다)
  - `nodeAt(id: number): BoardNode | null` (0~28이 아니거나 정수가 아니면 null)
  - `describeNode(id: number): string` (0 "출발점", 5 "첫 모서리", 10 "둘째 모서리", 15 "셋째 모서리", 22 "방", 그 밖은 "N번 칸")

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`nodes.test.ts`)
  - `29칸이고 id가 0부터 28까지 순서대로다`
  - `모든 칸이 viewBox 안에 있고 가장자리에서 30 이상 떨어져 있다`
  - `어느 두 칸도 56보다 가까이 있지 않다` (모든 쌍을 검사. 편집 실수로 칸이 겹치는 것을 막는다)
  - `좌표 값이 문서와 같다`: 0=(370,370), 1=(370,302), 5=(370,30), 10=(30,30), 15=(30,370), 22=(200,200), 20≈(313.33,86.67), 25≈(86.67,86.67), 28≈(313.33,313.33) (소수는 `toBeCloseTo`)
  - `칸 종류`: 0 start / 5·10·15 corner / 22 room / 20·21·23·24·25·26·27·28 diagonal / 나머지 edge
  - `서버 문서의 길 표와 어긋나지 않는다`: 테스트 안에 문서의 "출발 칸별 길" 표(0→1…19, 5→20,21,22,23,24,15,16,17,18,19, 10→25,26,22,27,28, 20→21,22,23,24,15…19, 21, 22→27,28, 23, 24, 25, 26, 27→28, 28→(없음), 19→(없음))를 옮겨 두고, `[from, ...route]`의 이어진 쌍이 모두 `LINKS`에 있는지, 그리고 마지막 칸이 0과 이웃인 칸(19, 28)이면 `LINKS`에 `[마지막, 0]`이 있는지 본다
  - `LINKS는 32개이고 중복이 없고 모두 0~28 안이다` (바깥 20 + D1 6 + D2 6)
  - `nodeAt은 범위 밖·소수·NaN이면 null`
  - `describeNode`: 0, 5, 10, 15, 22, 7의 문구

- [ ] **Step 2: 실패를 확인한다** — Run: `npx vitest run src/features/game/board/nodes.test.ts` / Expected: FAIL(모듈 없음)

- [ ] **Step 3: `nodes.ts`를 만든다** — 바깥 20칸은 네 모서리 사이를 5등분, 안쪽 대각선은 위 Global Constraints의 좌표로. 값을 손으로 적지 말고 모서리·방 좌표에서 계산하는 작은 도우미를 둬서 오타를 막는다. `NODES`와 `LINKS`는 `Object.freeze` 한다.

- [ ] **Step 4: 통과를 확인한다** — Run: 같은 명령 / Expected: PASS

- [ ] **Step 5: 커밋** — `git add -A && git commit -m "feat: 말판 칸 좌표와 길 표 (#14)"` (검사 통과 뒤에만)

### Task 2: 말을 칸별 묶음으로

**Files:**
- Create: `src/features/game/board/stacks.ts`
- Test: `src/features/game/board/stacks.test.ts`

**Interfaces:**
- Consumes: `PieceInfo`(`../protocol`), `nodeAt`(Task 1)
- Produces:
  - `interface Stack { node: number; pieceIds: number[] }`
  - `interface SideLayout { stacks: Stack[]; waiting: number[]; finished: number[] }`
  - `layoutSide(side: PieceInfo[]): SideLayout` — `stacks`는 `node` 오름차순, 각 `pieceIds`와 `waiting`·`finished`는 id 오름차순

- [ ] **Step 1: 실패하는 테스트를 쓴다**
  - `판 위의 말을 칸별로 묶는다`: 말 0,2가 7번 칸, 1이 12번 칸, 3은 대기 → `stacks` = [{7,[0,2]},{12,[1]}], `waiting` = [3]
  - `말 순서가 뒤섞여 와도 같은 결과다` (배열 순서를 뒤집어도 `toEqual`)
  - `졸업한 말과 입학 대기 말은 묶음에 넣지 않는다`, `네 말이 모두 졸업이면 stacks가 비고 finished가 4개다`
  - `ON_BOARD인데 node가 null이거나 0·29·-1·소수면 그 말은 건너뛴다` (나머지는 정상으로 묶이고 예외를 던지지 않는다)
  - `빈 배열이면 모두 빈 목록이다`

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/features/game/board/stacks.test.ts` / Expected: FAIL

- [ ] **Step 3: `layoutSide`를 구현한다** — 판 위의 칸은 1~28만 받는다(0은 말이 머무는 칸이 아니다). 유효성은 `nodeAt`으로 보되 `id === 0`은 제외한다.

- [ ] **Step 4: 통과 확인** — Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 말 상태를 칸별 묶음으로 바꾸는 함수 (#14)`

### Task 3: 말 하나 그리기

**Files:**
- Create: `src/features/game/board/PieceMarker.tsx`, `src/features/game/board/board.css`
- Modify: `src/features/university/api.ts`(타입 추가), `src/features/university/SchoolBadge.tsx`(받는 타입을 넓힘)
- Test: `src/features/game/board/pieceMarker.test.tsx`, `src/features/university/schoolBadge.test.tsx`(기존에 한 건 추가)

**Interfaces:**
- Consumes: `isHexColor`, `readableTextOn`(`@/shared/theme/schoolColor`), `env.apiBaseUrl`
- Produces:
  - `type SchoolLook = Pick<University, 'name' | 'shortName' | 'primaryColor' | 'symbolUrl'>` (`university/api.ts`에서 내보냄). `SchoolBadge`의 `school` prop은 `SchoolLook`을 받는다(`University`도 그대로 들어간다).
  - `PIECE_RADIUS = 24`
  - `PieceMarker(props: { x: number; y: number; count: number; look: SchoolLook; mine: boolean; label: string })` — `<g role="img" aria-label={label}>`를 (x,y)에 그린다.

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`<svg>` 안에 넣어 렌더)
  - `심볼이 있으면 API 서버 기준 주소의 그림을 흰 바탕 안에 그린다`: `<image>`의 `href`가 `${env.apiBaseUrl}${symbolUrl}`, `preserveAspectRatio`에 `meet`
  - `심볼을 못 불러오면(error 이벤트) 학교 색 와펜과 첫 글자로 바뀐다`
  - `심볼이 없으면 처음부터 와펜이다`
  - `학교 색이 틀린 형식이면 남색, 밝은 색이면 글자가 남색이다` (`#ffd700` → 글자 `#14213d`, `red`·빈 문자열 → 남색 바탕)
  - `학교 약칭이 빈 문자열이면 ?를 쓴다`
  - `개수가 1이면 숫자를 안 보이고, 2 이상이면 숫자를 보인다`
  - `내 말은 ub-piece--mine, 상대 말은 ub-piece--theirs 클래스를 갖는다`
  - `이름표(label)가 role=img의 이름이다`
  - `board.css`의 약속(파일 글자로 검사, `universityCss.test.ts`와 같은 방식): `.ub-piece--mine`은 `stroke: var(--color-gold)`이고 `stroke-dasharray`가 없고, `.ub-piece--theirs`는 `stroke: var(--color-navy)`와 `stroke-dasharray`가 있다. `board.css`에 `#` 색 글자가 없다.
  - `SchoolBadge`: 약칭·색·심볼만 가진 객체(`id` 없음)도 받는다(타입 오류가 나지 않는 호출 한 건)

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/features/game/board/pieceMarker.test.tsx` / Expected: FAIL

- [ ] **Step 3: 구현** — `SchoolLook` 추가와 `SchoolBadge` 타입 변경(동작은 그대로). `PieceMarker`는 반지름 24의 흰 원 + 고리(내 말 4px 금색 실선, 상대 말 3px 남색 점선, 스타일은 `board.css` 클래스로) + 심볼 `<image>`(원에 내접하는 정사각형 안, `preserveAspectRatio="xMidYMid meet"`, `onError`로 실패한 주소를 기억 — `SchoolBadge`와 같은 방식) 또는 와펜(학교 색 원 + `<text>` 첫 글자, 글자색은 `readableTextOn`). 개수 ≥ 2이면 오른쪽 위에 작은 원 숫자 배지. 터치 영역(반지름 28의 투명 원)은 #16에서 눌림을 더할 때 붙인다.

- [ ] **Step 4: 통과 확인** — Run: `npx vitest run src/features/game/board src/features/university` / Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 말 표시 조각과 학교 모양 타입 (#14)`

### Task 4: 대기석

**Files:**
- Create: `src/features/game/board/PieceTray.tsx`
- Modify: `src/features/game/board/board.css`
- Test: `src/features/game/board/pieceTray.test.tsx`

**Interfaces:**
- Consumes: `SchoolBadge`, `SchoolLook`
- Produces: `PieceTray(props: { look: SchoolLook; mine: boolean; waiting: number; finished: number })` — 입학 대기 N개와 졸업 M개를 작은 배지와 글자("입학 대기 3", "졸업 1")로 보인다. 이름표는 `내 말 · {학교 이름}` / `상대 말 · {학교 이름}`.

- [ ] **Step 1: 실패하는 테스트를 쓴다**
  - `입학 대기와 졸업 수를 글자로 보인다`(3, 1 → "입학 대기 3", "졸업 1")
  - `배지 개수는 대기 + 졸업과 같고 장식이라 스크린리더에 읽히지 않는다`
  - `졸업한 말은 흐리게 보이는 클래스(ub-tray__piece--finished)를 갖는다`
  - `0이어도 깨지지 않고 "입학 대기 0"을 보인다`, `네 말이 모두 졸업이면 "졸업 4"`
  - `이름표가 내 것·상대 것을 구분하고 학교 이름을 담는다`

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/features/game/board/pieceTray.test.tsx` / Expected: FAIL

- [ ] **Step 3: 구현** — 가로로 놓고, 배지 크기는 CSS(`1.75rem`)로 줄인다(`--patch-size`도 함께). 편 구분은 이름표 글자와 고리 대신 왼쪽 선(내 쪽 금색 실선, 상대 쪽 남색 점선).

- [ ] **Step 4: 통과 확인** — Expected: PASS

- [ ] **Step 5: 커밋** — `feat: 입학 대기·졸업 말 대기석 (#14)`

### Task 5: 말판 조립과 문서

**Files:**
- Create: `src/features/game/board/BoardView.tsx`
- Modify: `src/features/game/board/board.css`, `README.md`
- Test: `src/features/game/board/boardView.test.tsx`, `src/features/game/board/boardCss.test.ts`

**Interfaces:**
- Consumes: `NODES`·`LINKS`·`describeNode`·`BOARD_SIZE`(Task 1), `layoutSide`(Task 2), `PieceMarker`(Task 3), `PieceTray`(Task 4), `PieceInfo`
- Produces: `BoardView(props: { sides: PieceInfo[][]; mySeat: number | null; looks: (SchoolLook | null)[] })` — `looks`의 위치가 자리 번호. 위에 상대 대기석, 가운데 판, 아래에 내 대기석(`mySeat`가 null이면 자리 순서).

- [ ] **Step 1: 실패하는 테스트를 쓴다**
  - `칸 29개를 모두 그리고 각 칸에 data-node가 있다`
  - `모서리(5·10·15)·출발(0)·방(22)은 다른 클래스로 강조한다`(`ub-board__node--corner`, `--start`, `--room`)
  - `지름길 선을 포함해 LINKS 개수만큼 선을 긋는다`
  - `내 말과 상대 말을 칸 위치에 그린다`: 내 말 2개가 7번 칸, 상대 말 1개가 12번 칸 → 이름표 "내 말 2개, 7번 칸", "상대 말 1개, 12번 칸" 두 개만 있고 7번 칸의 묶음에 숫자 2
  - `졸업·대기 말은 판에 그리지 않고 대기석 숫자로 센다`
  - `sides가 비어 있으면(스냅샷 전) 빈 판만 그리고 오류가 없다`
  - `학교 정보가 없으면(null·undefined) 남색 와펜 ?로 그린다`
  - `ON_BOARD인데 node가 null인 말이 섞여 있어도 나머지를 그린다`
  - `판은 role=group 이름 "말판"이고, svg에 viewBox 0 0 400 400이 있다`
  - `boardCss.test.ts`: `.ub-board__svg`는 `width: 100%`, `height: auto`, `max-width`가 있고(가로 스크롤 방지), `board.css`에는 `#` 색 글자가 없다. 글꼴 확대에도 칸이 겹치지 않는 것은 Task 1의 거리 검사가 지킨다.

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/features/game/board/boardView.test.tsx` / Expected: FAIL

- [ ] **Step 3: 구현** — 판 바탕은 나무색(`--color-yut-light`) 둥근 사각형, 바깥 테두리와 지름길을 선으로(`--color-yut-grain`), 칸은 원(일반 반지름 9, 지름길 칸 9, 모서리 16 + 금색 고리, 방 20 + 주홍(`--color-vermilion`) 고리, 출발 칸 16 + "출발·도착" 작은 글자). 말 묶음은 칸 위에 `PieceMarker`로. 학교 정보가 없는 자리의 말은 `{ name: '', shortName: '?', primaryColor: '#14213d', symbolUrl: null }`. 이름표는 `describeNode`로 만든다. README의 폴더 구조에 `board/`를 더하고 "게임 실시간 연결" 절 아래에 "말판" 절을 한 단락 더한다(칸 번호는 `docs/game-board.md`가 기준, SVG를 쓴 이유, 눌림은 #16에서).

- [ ] **Step 4: 전체 검사** — Run: `npm run format && npm run check` / Expected: 모두 통과

- [ ] **Step 5: 커밋** — `feat: 말판 SVG 조립과 문서 (#14)`

### Task 6: 눈으로 확인 (커밋하지 않음)

**Files:**
- 임시: `src/pages/BoardPreview.tsx`와 `router.tsx`의 임시 경로 `/dev/board` (**커밋하지 않는다**, 끝나면 `git checkout`/삭제로 되돌린다)

- [ ] **Step 1:** 정적 데이터(업힌 말, 모서리·방 위의 말, 대기·졸업 섞임, 심볼 있는 학교와 없는 학교, 같은 학교끼리)로 임시 페이지를 만든다. 심볼은 개발 서버의 `ubnori-frontend` 미리보기(`preview_start`)로 연다.
- [ ] **Step 2:** 폭 320·375·768·1280에서 스크린샷과 `read_page`로 확인한다: 가로 스크롤 없음, 칸·말이 겹치지 않음, 모서리·방이 한눈에 구분됨, 내 말/상대 말 구분(색 없이도), 업힌 말 숫자가 읽힘, 글꼴을 키워도 대기석이 깨지지 않음. 콘솔 오류 없음.
- [ ] **Step 3:** 임시 파일을 지우고 `git status`가 깨끗한지 확인한다. 못 본 것(실제 서버의 학교 심볼 그림 등)은 PR에 적는다.

### 마무리

- 전체 브랜치 리뷰는 사용자에게 먼저 "PR 전에 Opus로 전체 리뷰를 한 번 진행할까요?"를 묻고 한다. PR은 한국어 본문, `Closes #14`, 담당자 dongyuppen, "설계 선택 (검토 부탁)", 확인한 것/못 한 것을 적는다.
