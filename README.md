# ubnori-frontend

윱놀이 프런트엔드 · React 19, TypeScript, Vite, React Router

## 요구 사항

- Node.js 22.22 이상 (React Router 요구 사항), npm
- 로그인 등 서버 기능을 쓰려면 [ubnori-backend](https://github.com/UbNori/ubnori-backend)를 로컬에서 실행한다 (`docker compose up -d --wait` 후 `./gradlew bootRun`)

## 시작하기

```bash
npm install
npm run dev      # http://localhost:5173
```

## 스크립트

| 명령                              | 설명                               |
| --------------------------------- | ---------------------------------- |
| `npm run dev`                     | 개발 서버 (포트 5173 고정)         |
| `npm run build`                   | 타입 검사 후 운영용 빌드 (`dist/`) |
| `npm run preview`                 | 빌드 결과를 로컬에서 확인          |
| `npm run typecheck`               | 타입 검사                          |
| `npm run lint`                    | 린트 (경고도 실패로 본다)          |
| `npm run format` / `format:check` | Prettier로 고치기 / 검사만         |
| `npm test` / `test:watch`         | 테스트 (Vitest)                    |

## CI

PR과 main 푸시마다 GitHub Actions(`.github/workflows/ci.yml`)가 검사를 돌린다. Node 24에서 `npm ci`(잠금 파일 그대로 설치) 후 형식 검사, 린트, 타입 검사, 테스트, 빌드를 차례로 실행하며, **앞 단계가 실패해도 나머지를 계속 실행해** 고칠 것을 한 번에 보여 준다. PR은 CI가 통과한 뒤에 머지한다. 로컬에서는 `npm run check`로 같은 검사를 돌릴 수 있다.

## 환경변수

`.env.example`을 `.env.local`로 복사해 쓴다 (`.env.local`은 커밋하지 않는다).

| 이름                       | 설명                                                                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`        | 백엔드 API 주소 (끝 슬래시 없이). **개발**에서는 비워 두면 `http://localhost:8080`. **운영 빌드**에서는 반드시 지정해야 하며, 없거나 형식이 틀리면 앱이 시작할 때 이유와 함께 오류를 낸다           |
| `VITE_SITE_URL`            | 앱을 올린 주소(예: `https://example.com`, 경로 없이). 빌드할 때 링크 미리보기 그림 주소에 쓴다. 비우면 그림 태그 없이 빌드하고, 형식이 틀리면 빌드가 실패한다. 배포할 때 호스팅의 환경변수에 넣는다 |
| `VITE_SHOW_SCHOOL_SYMBOLS` | `true`일 때만 학교 교표를 보인다. 상표권 확인 전까지는 비워 둔다(학교 색 + 첫 글자의 임시 아이콘을 보인다)                                                                                          |

값은 `import.meta.env`를 직접 읽지 말고 `@/shared/config/env`의 `env`로 가져온다.

## 폴더 구조

```
src/
├── app/          앱 골격: 라우터(router.tsx), 화면 주소(paths.ts), 공통 틀(RootLayout.tsx: 토스트·세션 알림)
├── features/     기능 단위 코드
│   ├── auth/       가입·로그인 폼, 입력 검사, 인증 API, 로그인 상태(AuthProvider·useAuth), 접근 규칙
│   ├── game/       게임 실시간 연결(STOMP)과 한 판의 상태: protocol·reducer·gameStore·connection, 화면용 훅(useRealtime, useGame)
│   │   └── board/  말판 SVG: nodes(칸 좌표·길)·stacks(칸별 묶음)·PieceMarker·PieceTray·BoardView
│   │   └── play/   게임 화면: GameView(차례·말판·조작)·TurnPanel·ActionPanel·yut(결과 이름·움직일 말 후보)·countdown·useGameLooks, 끝난 판의 ResultPanel
│   │   └── record/ 끝난 판의 서버 기록: getGameRecord·useGameRecord(저장이 늦으면 다시 조회)·myDelta
│   ├── match/      로비: 빠른 대전·친선전 호출(matchApi)과 초대 코드 규칙, 흐름 훅(useLobby), 화면 부품(LobbyHome·QueueWaiting·RoomWaiting)
│   ├── landing/    랜딩 화면의 구역들(소개·규칙·참여 학교·랭킹 미리보기)
│   └── university/ 참여 학교 조회(useUniversities)
├── pages/        화면 하나당 파일 하나 (아직 만들지 않은 화면은 자리표시)
├── shared/       여러 화면이 함께 쓰는 코드
│   ├── api/      서버 통신 (api 클라이언트, ApiError, 로그인 세션, QueryClient)
│   ├── config/   환경변수
│   ├── theme/    학교 컬러 테마 (SchoolTheme, 글자색 대비 계산)
│   └── ui/       공통 컴포넌트 (Button, TextField, Modal, Toast, Spinner, JacketHeader, SchoolPatch)
├── styles/       디자인 토큰(tokens.css)과 기본 스타일(base.css)
├── assets/brand/ 로고 SVG (사용 규칙은 docs/brand.md)
└── test/         테스트 공통 설정
```

`@/`는 `src/`를 가리킨다 (`import { env } from '@/shared/config/env'`). 바꿀 때는 `vite.config.ts`의 `alias`와 `tsconfig.app.json`의 `paths`를 함께 고친다.

## 화면 주소

주소 문자열은 직접 쓰지 않고 `@/app/paths`에서 가져온다. 접근 제한은 아래 "화면 접근 제한" 참고.

| 주소                                         | 화면                                                                                 |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| `/`                                          | 랜딩                                                                                 |
| `/login`, `/signup`                          | 로그인, 회원가입                                                                     |
| `/onboarding`                                | 학적 인증                                                                            |
| `/terms`, `/privacy`, `/document-collection` | 약관 본문(이용약관, 개인정보처리방침, 증명서 수집·이용 동의). 로그인 없이 볼 수 있다 |
| `/lobby`                                     | 로비                                                                                 |
| `/game/:gameId`                              | 게임                                                                                 |
| `/ranking`                                   | 랭킹                                                                                 |
| `/me`                                        | 마이페이지                                                                           |
| `/admin/*`                                   | 관리자                                                                               |
| 그 밖                                        | 404 안내                                                                             |

## 디자인 시스템

방향은 **나무 테마("멍석 한 판")**: 어두운 마루 위에 한지·나무·단청이 놓인다. 설계는 `docs/superpowers/specs/2026-12-30-wood-theme-design.md`이고, 게임 판·윷 던지기·화면별 꾸밈은 그 설계의 순서대로 바꾸는 중이라 옛 모양(과잠·와펜)이 일부 남아 있다.

- **값은 토큰으로만 쓴다.** 색·글꼴·간격·모양은 `src/styles/tokens.css`의 변수(`var(--space-4)` 등)로 정하고, 컴포넌트 CSS(`src/shared/ui/*.css`)에 색값을 직접 쓰지 않는다(`src/assets/wood/`의 SVG 안은 예외). 클래스 이름은 `ub-` 접두사. 색 조합의 대비(글자 4.5:1, 큰 글씨·입력 테두리 3:1)는 `tokens.test.ts`가, 테마의 CSS 약속은 `woodThemeCss.test.ts`가 지킨다.
- **바탕과 글자색**: 화면 바탕은 마루(`--color-floor`)이고 바탕 글자는 `--color-on-wood`다. 화면 내용은 `.ub-page`(한지, `--color-bg`) 위에 놓고 글자는 먹색(`--color-text`)이다. 카드·입력·창은 `--color-surface`. **마루에 직접 놓거나 `body`에 붙이는 것(창 등)은 글자색과 초점 테두리를 따로 확인한다.** 한지 위 글자에는 옅은 주홍(`--color-vermilion`)·놋색을 쓰지 않는다(흐리다).
- **글꼴**: 제목은 `--font-display`(Black Han Sans, 굵기 400 하나), 본문은 `--font-sans`(IBM Plex Sans KR 400·700). `@fontsource` 패키지로 앱에 담아 외부 글꼴 서버를 부르지 않고, 글자 묶음별로 나뉘어 있어 화면에 쓰인 것만 받는다. 두께를 늘리면 받는 크기가 늘어난다.
- **버튼 종류**: `primary`·`brand`(단청 주홍에 놋 테, 학교와 상관없이 같다), `secondary`(나무 패), `danger`(짙은 주홍).
- **현판 머리** `<JacketHeader title schoolColor back steps />`: 나무 현판에 첫 화면으로 가는 흰 로고, 제목(h1), 뒤로 가기, 단계 표시, 아래 단청 줄. `schoolColor`를 주면 그 줄이 학교 색 끈이 된다. 머리 안의 초점 테두리는 놋색이다. **모든 화면이 자기 머리를 그린다**(공통 머리는 없다). 로그인 상태를 확인하는 동안의 머리는 `RouteGuard`가 그린다. `layout="centered"`는 큰 로고를 가운데에(로그인), `layout="hero"`는 첫 화면용이다. 시안에 제목이 없는 화면은 `hideTitle`로 눈에만 숨긴다.
- **와펜** `<SchoolPatch letter color variant />`: 학교 첫 글자를 얹은 원. `home`(학교 색 바탕), `pending`(점선, 심사 중).
- **학교 표시** `<SchoolBadge school labelled />`(`features/university`): **교표(학교 심볼)는 상표권 확인 전까지 보이지 않고** 임시 아이콘(와펜)을 보인다. `VITE_SHOW_SCHOOL_SYMBOLS=true`로 켜면 교표를 먼저 보인다. 교표 주소는 `symbolSrc()`로만 만든다(서버의 `symbolUrl`은 **API 서버 기준 경로**라 앞에 `env.apiBaseUrl`을 붙여야 한다). 켰을 때 교표는 **원으로 자르지 않고** 흰 바탕에 통째로 놓고, 없거나 못 불러오면 와펜이다. 학교 이름이 옆에 없는 곳에서는 `labelled`를 켠다. 첫 화면의 "참여 학교"는 개수와 아이콘 격자이고, 이름은 대체 글과 마우스를 올렸을 때 보인다. **교표 파일은 이 레포에 두지 않는다**(넣는 방법은 백엔드 README "학교 데이터와 심볼").
- **관리자 머리** `AdminHeader`: 남색 바탕, 첫 화면으로 가는 로고, "관리자" 글자, 금색 선(줄무늬·와펜 없음). 관리자 라우트 묶음의 `AdminLayout`이 한 번만 그려서 2단계 인증 확인 중·오류·등록·코드 입력·목록·상세·404 어디서나 있다(`RouteGuard`의 확인 중 머리도 관리자 주소면 이것이다). 화면 제목(h1)은 머리가 아니라 본문에 있다. 관리자 전용 CSS는 `features/admin/adminShell.css`(머리·인증 카드)와 `verifications/admin.css`다. 심사 상세는 학적 인증의 `onb-*` 클래스를 쓰지 않고 `adm-summary`·`adm-result`·`adm-memo`를 쓴다.
- **학적 인증의 머리** `<OnboardingHeader title step schoolColor />`: 제목과 4단계 표시(약관·학교·증명서·심사)를 한 곳에서 만든다. 신청 중에는 고른 학교의 색 끈, 심사 중·반려에서는 신청한 학교의 색 끈이다. 심사 현황 응답에는 학교 번호와 이름만 있어서 `useSubmittedSchool`이 공개 학교 검색을 이름으로 불러 번호가 같은 학교를 찾는다(서버 변경 없음). 못 찾거나 실패하면 기본 단청 줄이고 와펜은 학교 이름의 첫 글자다.
- **학교 컬러**: 학교 색은 교표·와펜, 말, 명패, "내 학교" 표시, 머리 아래 끈에만 쓴다. 학교 컬러가 필요한 화면은 `<SchoolTheme primaryColor={university.primaryColor}>`로 감싼다. `--school-primary`, `--school-on-primary`(그 위 글자색), `--school-primary-soft`(옅은 배경), `--school-accent`(한지 위 테두리·진행 막대용, 너무 밝은 학교 색이면 남색)가 바뀐다. 글자색은 흰색·남색·검정 중 **대비 4.5:1 이상**이 되는 쪽이 자동으로 정해진다. 감싸지 않으면 남색을 쓴다.
- 컴포넌트는 `@/shared/ui`에서 가져온다. 토스트는 앱 최상단(`RootLayout`)에 `ToastProvider`가 있어 어디서든 `useToast().show('메시지', 'success' | 'error' | 'info')`로 쓴다.
- **모바일 우선**: 기본 스타일이 모바일 기준이고 `40rem`(640px) 이상에서 넓게 조정한다. 버튼·입력은 터치하기 편한 최소 높이(2.75rem)를 지키고, 입력 글자는 16px 이상(iOS 확대 방지). 한글은 띄어쓰기에서 줄을 바꾼다.
- 화면 본문은 `<main className="ub-page">`(마루 위의 한지 한 장, 넓은 화면 최대 64rem), 가입·로그인처럼 좁은 화면은 `ub-page ub-page--narrow`.

## 서버 통신

`@/shared/api`의 `api`로만 서버를 부른다(`fetch`를 직접 쓰지 않는다).

```ts
const universities = await api.get<University[]>('/api/universities', { auth: false });
await api.post('/api/auth/login', { email, password }, { auth: false });
```

- 응답의 공통 형식(`{success, data | error}`)을 벗겨 **data만** 돌려주고, 실패는 `ApiError`(`status`, `code`, `message`, `fieldErrors()`)로 던진다. `message`는 사용자에게 그대로 보여 줘도 되는 한국어이고, 서버에 닿지 못하면 `NETWORK_ERROR`/`TIMEOUT`(status 0)이다. 어떤 오류든 `errorMessage(error)`로 화면용 문장을 얻는다.
- 로그인·가입처럼 토큰이 필요 없는 API는 `{ auth: false }`로 부른다. 그 외에는 Access 토큰을 자동으로 붙인다.
- **401(`UNAUTHORIZED`)이면 쿠키의 Refresh 토큰으로 재발급한 뒤 원래 요청을 한 번만 다시 보낸다.** 재발급은 동시에 하나만 보낸다(Refresh 토큰은 한 번 쓰면 폐기되므로, 요청마다 따로 재발급하면 멀쩡한 로그인이 풀린다). Refresh 토큰까지 못 쓰면 `api.session.expire()`로 로그아웃 처리하고 `api.session.onExpired()` 구독자에게 알린다. 네트워크·서버 오류로 재발급이 실패한 것은 로그인을 풀지 않는다.
- 403(`VERIFICATION_REQUIRED`, `ACCOUNT_SUSPENDED` 등)은 재발급 없이 그대로 던진다. 어느 화면으로 안내할지는 라우트 가드가 정한다.
- Access 토큰은 XSS를 피하려고 **메모리에만** 둔다(`api.session`). 새로고침 직후에는 `api.restoreSession()`을 한 번 불러 로그인 상태를 복원한다(없거나 만료면 `null`).
- 조회는 TanStack Query로 한다. `createQueryClient()`가 4xx는 재시도하지 않고 네트워크·5xx만 두 번 재시도하며, 변경(mutation)은 자동 재시도하지 않는다. 취소 신호는 `queryFn: ({ signal }) => api.get(path, { signal })`로 넘긴다.

## 게임 실시간 연결

서버와 실시간으로 주고받는 통로다(`src/features/game`). 서버 쪽 계약은 백엔드 README의 "실시간 연결", "빠른 대전 매칭", "친선전 방"과 `docs/game-board.md`, 설계는 `docs/superpowers/specs/2026-12-10-game-play-slice-design.md`.

- **구조**: 연결(`connection.ts`)은 React 밖의 객체이고 `Transport` 인터페이스 뒤에서 `@stomp/stompjs`를 쓴다(`stompTransport.ts`, 테스트는 `testing/fakeTransport.ts`). 서버 메시지를 상태로 바꾸는 규칙은 순수 함수 `reducer.ts`, 상태는 Zustand 스토어 `gameStore.ts`다. 화면은 스토어만 구독한다: `useGameStore((s) => s.game)`.
- **화면이 쓰는 훅**: `useRealtime()`(로비·대기실: 보이는 동안 연결을 연다), `useGame(gameId)`(판: 연결 + 판 토픽 구독 + `sync`). 연결은 앱에서 **하나**를 나눠 쓰고, 쓰는 화면이 모두 사라진 지 1초 뒤에 닫는다(개발 모드의 이중 마운트에서 끊고 다시 열지 않으려는 것). 요청은 `useGameConnection()`의 `sendThrow()`·`sendMove(result, pieceId)`·`sendEmote(emote)`로 보낸다(보냈으면 true, 이미 기다리는 중이면 false).
- **접속 순서**: 연결(`CONNECT`에 토큰) → 사용자 큐(`/user/queue/match`·`errors`·`snapshot`) 구독 → 판 토픽 구독 → **그다음** `sync`. 스냅샷이 3초 안에 안 오면 `sync`를 다시 보내고(5번까지), 그래도 없으면 `syncFailed`와 알림. 매칭·방 만들기 `POST`는 구독이 끝난 뒤에만 보낸다.
- **`seq` 규칙**(reducer): 스냅샷은 통째로 교체. 그 뒤에는 정확히 다음 번호의 `ACTION`만 적용하고, 이미 본 번호는 버리고, 건너뛴 번호는 적용하지 않고 `sync`한다. `PRESENCE`·`EMOTED`는 `seq`와 무관하게 받는 대로 반영한다. 화면은 서버가 준 `turn`을 그대로 믿는다. **예외 하나**: `TURN_CHANGED`에는 `turn`이 없어서, 서버 엔진이 새 차례를 시작하는 값(던지기 한 번)으로 맞춘다. 서버 엔진(`Turn.start()`)을 확인한 값이다.
- **스냅샷보다 앞선 방송**: 서버는 `sync`를 잠금 없이 읽어 보내서, 스냅샷보다 나중 행동의 `ACTION`이 먼저 올 수 있다. 스냅샷 전의 `ACTION`은 적용하지 않고 번호만 기억해 두었다가(`heardSeq`), 스냅샷이 그보다 오래된 것이면 `sync`를 한 번 더 보낸다.
- **판 구독 거절**: 없는 판(`GAME_NOT_FOUND`)이나 참가자가 아닌 판(`NOT_GAME_PLAYER`)을 구독하면 서버가 ERROR 프레임을 보내고 연결을 닫는다. 이때는 `gameError`를 켜고 그 판은 다시 구독하지 않는다(연결은 로비를 위해 다시 연다). UUID 모양이 아닌 판 번호는 서버가 `FORBIDDEN`으로 연결을 닫으므로 보내기 전에 `GAME_NOT_FOUND`로 처리한다.
- **요청 잠금**: 던지기·이동을 보내면 방송이 올 때까지 `awaiting`이 켜져 있고(더블클릭 방지), 방송·오류가 안 오면 5초 뒤에 풀고 `sync`한다. `GAME_STATE_STALE`·`GAME_BUSY`는 사용자에게 알리지 않고 `sync`로 맞춘다.
- **재연결**: 소켓이 닫히면(서버의 ERROR 프레임이 유실돼도) 1초부터 2배씩 늘려 가며(최대 30초) 다시 연결한다. **연결할 때마다 새 토큰**을 쓰고(`token.ts`: 만료가 60초 안이면 재발급), 서버가 토큰을 거절(`UNAUTHORIZED`)하면 다음 시도는 강제로 재발급한다. **연달아 두 번** 거절당하거나 `VERIFICATION_REQUIRED`·`ACCOUNT_SUSPENDED`·`FORBIDDEN`이면 재시도 없이 멈춘다(`connection: 'closed'`, `closedReason`). 로그인이 풀리면(로그아웃) 연결을 닫고 상태를 비운다.
- 서버 오류(`/user/queue/errors`)는 토스트로 알린다. `GAME_NOT_FOUND`·`NOT_GAME_PLAYER`는 `gameError`에도 담아 화면이 로비로 보낼 수 있게 한다.

## 말판

윷판은 SVG로 그린다(`src/features/game/board`). 칸이 29개, 말이 최대 8개라 PixiJS 같은 캔버스 라이브러리의 이점이 필요 없고, React 안에서 선언적으로 그려지며 jsdom 테스트와 접근성(칸·말 이름표)을 그대로 쓸 수 있고 번들이 늘지 않는다. 막힐 만큼 느려지면 그때 바꾼다(좌표 표 `nodes.ts`와 말 상태 `stacks.ts`는 그리기 방식과 분리돼 있다).

- **칸 번호와 길은 서버가 정한다**: 백엔드 `docs/game-board.md`(0=참먹이, 1~19 바깥 테두리, 5·10·15 모서리, 20~28 지름길, 22=방)가 기준이고, `nodes.test.ts`가 그 문서의 길 표와 어긋나지 않는지 본다. 화면은 규칙을 판정하지 않고 서버가 준 `sides`(자리별 말 4개)를 그리기만 한다.
- **좌표**는 `viewBox="0 0 400 400"` 한 장이고 화면 폭에 맞춰 줄어든다. 가장 가까운 두 칸이 약 57.8 떨어져 있어(테스트가 56 미만을 막는다) 이웃한 칸의 말이 겹치지 않는다.
- **말**: 같은 칸의 같은 편 말은 하나로 겹쳐 개수를 숫자로 보인다. 입학 대기·졸업한 말은 판 밖 대기석(`PieceTray`)에 숫자로 센다. 학교 심볼은 흰 바탕 안에 통째로 놓고(원으로 자르면 잘린다), 없거나 못 불러오면 학교 색 와펜이다. 편은 색만으로 구분하지 않는다(내 말은 금색 실선 고리, 상대 말은 남색 점선 고리).
- 눌러서 말을 고르는 동작은 게임 화면(#16)에서 더한다.

## 게임 화면

`/game/:gameId`(`src/pages/GamePage.tsx`)는 판을 구독해 서버 상태를 받고, `GameView`(`src/features/game/play`)가 그린다. `GameView`는 props만 받는 표시·조작 조각이라 스토어·연결 없이 테스트한다.

- **규칙은 서버가 판정한다.** 화면은 서버가 준 `turn`으로 단계만 읽는다: 던질 기회가 남았으면 던지는 단계(`throwsLeft > 0`), 없고 결과가 쌓여 있으면 움직이는 단계. 내 차례이고 방송을 기다리는 중(`awaiting`)이 아닐 때만 던지기·결과 고르기·말 누르기가 켜진다. 요청을 보내도 화면을 미리 바꾸지 않는다(방송이 와야 바뀐다).
- **움직일 말 후보**는 `yut.ts`의 `moveCandidates`가 좁힌다(판 위 묶음의 가장 작은 번호, 빽도가 아니면 가장 작은 대기 말). 실제로 갈 수 있는지는 서버가 `PIECE_CANNOT_MOVE`로 거절하고 연결이 토스트로 알린다.
- **한 번에 보내기**: 쌓인 결과 종류가 하나뿐이고 후보가 하나뿐이면 누르지 않아도 같은 판 번호에서 한 번만 보낸다. 못 보내도 말이 눌리는 상태로 남아 직접 누를 수 있다.
- **학교 모양**: 서버 스냅샷에는 학교 정보가 없어서, 내 학교는 학적 인증 현황(`/api/verifications/me`)의 신청에서, 상대 학교는 짝 알림(`matchFound`)에서 얻는다(`useGameLooks`). 주소로 바로 들어오거나 새로고침하면 상대 학교가 없어 남색 와펜이다.
- **결과 화면**(`ResultPanel`): 승패·이유는 방송으로 받은 판 상태(`winnerSeat`·`endReason`·`mySeat`)에서 바로 그리고, 점수·양쪽 요약·판 종류는 `GET /api/games/{id}`(`useGameRecord`)에서 온다. 서버는 끝난 판을 비동기로 저장해 직후엔 404 `GAME_NOT_FOUND`라서, 404일 때만 2초 간격으로 8번까지 다시 조회한다(그동안 점수 줄은 "점수를 계산하는 중이에요"). `mmrDelta`가 null이면(친선전 등) "점수에 반영되지 않은 판이에요"이고 0으로 읽지 않는다. 기록을 못 불러와도 승패 카드와 로비 링크는 그대로다. "다시 하기"는 기록이 `QUICK`일 때만 나오고, 로비로 `state={{ rematch: true }}`를 실어 보내 로비가 서버 확인·연결이 끝난 뒤 빠른 대전을 한 번만 시작한다(시작하면 표시를 지워 새로고침에서 되풀이되지 않는다). 학교 점수 변동은 백엔드 #32 이후에 더한다.

## 로비·대기실

`/lobby`(`src/pages/LobbyPage.tsx`)는 `useLobby`(`src/features/match`)의 값으로 세 화면 중 하나를 그린다: 시작(`LobbyHome`: 빠른 대전·친선전 방 만들기·코드 입장·진행 중인 판 카드), 줄 대기(`QueueWaiting`), 방 대기(`RoomWaiting`). 세 화면은 값과 콜백만 받는 표시 부품이다.

- **접속 순서**: 연결과 `/user/queue/match` 구독이 끝난 뒤에만 줄 서기·방 만들기·입장을 보낸다(알림을 놓치지 않으려고). 연결 전에는 버튼이 잠기고 이유를 알린다.
- **`MATCHED`의 뜻**: 어떤 호출의 응답이든 `MATCHED`면 판이 이미 만들어진 것이다. 취소·방 닫기가 늦은 경우도 같아서 "취소했어요"가 아니라 판으로 간다.
- **알림 유실 대비**: 기다리는 동안 3초마다 서버에 다시 묻는다. 줄 대기 중 서버가 줄을 잃었으면(`NONE`) 다시 서고, 연결이 끊겼다 돌아와도 다시 선다. 방은 서버에 남으므로 다시 만들지 않는다.
- **새로고침**: 방은 서버에 10분 남아 있어 코드와 남은 시간을 되찾는다. 빠른 대전 줄은 연결이 끊기면 서버가 빼므로(백엔드 README) 새로고침하면 시작 화면으로 돌아온다(조용히 다시 서지 않는다). 연결만 끊겼다 돌아온 경우는 위처럼 다시 선다.
- **진행 중인 판**: 로비에 들어올 때 서버가 알려 주면 자동으로 이동하지 않고 "진행 중인 판으로" 카드를 보인다(판 화면에서 일부러 로비로 나온 사람을 되돌려 보내지 않으려고). 카드가 있는 동안 새로 시작할 수 없다.
- **짝 정보(`matchFound`)**: 로비에 들어올 때 비우고, 판으로 이동할 때는 남겨 둔다(판 화면이 상대 학교를 읽는다). 로그아웃하면 게임 상태와 함께 비운다.
- **떠날 때**: 빠른 대전 줄에 선 채 로비를 떠나면 줄에서 나온다. 방은 그대로 둔다(10분 뒤 서버가 닫는다).
- **초대 코드**: 6자, `I L O 0 1`을 뺀 31글자. 보내기 전에 공백을 모두 지우고 대문자로 바꾼다. 모양이 틀리면 요청 없이 안내하고, 서버의 404는 코드가 틀렸는지 닫혔는지 구분하지 않는다.

## 로그인 상태

- `AuthProvider`(`main.tsx`)가 앱을 열 때 한 번 `api.restoreSession()`으로 로그인 상태를 복원하고, 이후 변화를 `useAuth()`로 전한다: `{ status: 'loading' | 'ready', auth, restoreError }`. **`loading`인 동안 `auth`가 null이어도 비회원이 아니다.** 화면 접근 제한은 `ready`가 된 뒤에 판단해야 한다.
- 서버·네트워크 오류로 복원에 실패하면 `restoreError`에 담겨 "로그인 안 됨"과 구분된다.
- 가입·로그인·로그아웃은 `features/auth/authApi.ts`. 가입은 이어서 자동 로그인하고, 로그인 후 화면은 `homePathFor(accountStatus)`가 정한다(ACTIVE → 로비, 인증 전·심사 중·반려 → 학적 인증).
- 입력 검사(`validation.ts`)는 백엔드 규칙을 그대로 따른다. 서버가 더 엄격히 거절하면 응답의 필드 오류가 같은 칸에 표시된다.

## 화면 접근 제한

`src/app/router.tsx`에서 화면을 `<RouteGuard access="...">`로 묶는다. 규칙 본체는 `features/auth/access.ts`(`decideAccess`)에 있고, 서버가 최종 판단하므로 이 규칙은 **화면 안내용**이다.

| 접근 수준  | 화면                         | 허용                 | 그 외                                                     |
| ---------- | ---------------------------- | -------------------- | --------------------------------------------------------- |
| `guest`    | 로그인, 가입                 | 비회원               | 로그인한 사람은 상태에 맞는 화면으로                      |
| `signedIn` | 학적 인증                    | 로그인한 누구나      | 이미 ACTIVE면 로비로, 비회원은 로그인으로                 |
| `active`   | 로비, 게임, 랭킹, 마이페이지 | ACTIVE 회원          | 비회원은 로그인으로, 인증 전·심사 중·반려는 학적 인증으로 |
| `admin`    | 관리자                       | ACTIVE 상태의 관리자 | 일반 회원은 로비로                                        |

- 로그인 상태를 **복원하는 동안(`loading`)은 판단을 미루고** 로딩을 보여 준다(로그인 화면으로 잘못 튕기지 않게).
- 로그인이 필요해서 쫓겨난 사람은 로그인 뒤 **원래 가려던 화면**으로 돌아간다(인증을 마친 회원만, 앱 안의 경로만 따른다).
- 가드는 로그인 상태를 실시간으로 따라가므로, 상태가 바뀌면 화면이 알아서 옮겨 간다. 도중에 서버가 `VERIFICATION_REQUIRED`(403)로 거부하면 api 클라이언트가 재발급으로 최신 상태를 받아 와 세션을 갱신하고, `ACCOUNT_SUSPENDED`(403)이면 로그인을 끝내고 알림(`SessionNotices`)을 띄운다.
- 역할(`role`)은 로그인 응답에 없어서 **Access 토큰(JWT)의 role 클레임**을 읽는다(`useAuth().role`). 서명은 검증하지 않으며 메뉴·화면 분기에만 쓴다.

## 약관 동의

- 학적 인증(`/onboarding`)의 **첫 단계**다. 신청할 수 있는 회원(인증 전·반려)이 들어오면 `GET /api/consents/me`로 동의 현황을 보고, 필수 3종(이용약관, 개인정보처리방침, 증명서 수집·이용)에 모두 동의하지 않았다면 `ConsentStep`을 먼저 보여 준다. 심사 중인 회원에게는 묻지 않는다.
- 화면은 서버가 준 **문서 버전을 그대로 돌려보낸다**(`POST /api/consents`). 열어 둔 사이 버전이 올라가 `INVALID_CONSENT`(409)가 오면 안내하고 현황을 새로 불러와 처음부터 다시 받는다. 신청 API가 `CONSENT_REQUIRED`(428)를 주면 이 화면으로 보내면 된다.
- 약관 본문은 `features/consent/documents.ts`에 있다. **본문을 고쳐 다시 동의를 받아야 하면 그 문서의 `effectiveDate`와 백엔드 `ConsentPolicy`의 버전을 함께 올린다.**

## 학교·학적 상태 선택

- 약관 동의 다음 단계(`features/onboarding/SchoolStep`)다. 학교는 이름·줄임말로 검색하고(입력을 멈춘 250ms 뒤 서버 `GET /api/universities?query=`를 부른다, `useUniversitySearch`), 결과에서 라디오로 고른다. 학적 상태(재학·휴학·졸업)를 고르면 올려야 하는 서류를 안내한다.
- 학교를 고르면 그 학교 컬러가 화면(`SchoolTheme`)에 입혀진다. 목록의 각 학교에는 심볼(`SchoolBadge`)이 붙고, 심볼이 없으면 학교 색 와펜이다.
- 고른 값(`SchoolSelection`: 학교, 학적 상태)은 `OnboardingFlow`가 화면 안에만 들고 있다가 증명서 올리기 단계(다음 이슈)에서 신청에 쓴다. 새로고침하면 처음부터다.

## 증명서 올리기와 신청

- 학교·학적 상태 다음 단계(`features/onboarding/UploadStep`)다. 파일마다 **업로드 URL 발급(`POST /api/verifications/upload-url`) → 브라우저가 S3에 직접 `PUT`** 하고, 모두 올리면 **인증 신청(`POST /api/verifications`)** 으로 학교·학적 상태·파일 키를 보낸다. 신청에 성공하면 계정이 심사 중(`UNDER_REVIEW`)이 되고, 화면의 로그인 상태도 같이 바꿔(`useApplyVerification`) 가드·학적 인증 화면이 심사 중으로 넘어간다.
- 올리기 전에 종류(PDF/JPG/PNG), 크기(10MB), 개수(3개)를 사전 검사한다(`uploadPolicy.ts`, 백엔드 `UploadPolicy`와 같아야 하고 서버가 다시 검사한다). 진행률은 `fetch`가 알려 주지 않아 `XMLHttpRequest`로 올린다(`s3Upload.ts`).
- 올리기에 실패하면 파일별로 "다시 시도"가 나오고, 다시 시도할 때마다 **새 업로드 URL**을 받는다(URL은 5분만 유효). 올리는 중에 지우면 요청을 중단한다.
- 신청이 `CONSENT_REQUIRED`(428)로 거절되면 동의 현황을 새로 받아 약관 동의 화면으로 돌려보낸다.
- 브라우저가 S3에 직접 올리려면 **버킷 CORS(출처·`PUT`·`Content-Type`)** 가 필요하다(인프라 레포 할 일, 로컬 S3Mock은 허용).

## 심사 현황과 재신청

`/onboarding`은 계정 상태에 따라 다른 화면을 보여 준다(`pages/OnboardingPage.tsx`).

| 계정 상태 | 화면                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 인증 전   | 약관 동의 → 학교·학적 상태 → 증명서 올리기·신청                                                                                                       |
| 심사 중   | `ReviewPendingScreen`: 신청 내용, 보통 24시간 안에 이메일로 알려 준다는 안내, 규칙 링크. 30초마다·창으로 돌아올 때·"결과 확인하기"로 현황을 다시 확인 |
| 반려      | `RejectedScreen`: 반려 사유(코드 6종, `rejectReason.ts`의 문장)와 관리자 메모 → "다시 신청하기"로 신청 단계를 처음부터(지난 파일은 다시 못 쓴다)      |

- 현황은 `GET /api/verifications/me`(`useVerificationStatus`)로 받는다. **서버의 계정 상태가 화면의 로그인 상태와 다르면 로그인 상태를 서버 기준으로 맞춘다.** 그러면 라우트 가드가 알아서 옮겨 준다(승인되면 로비로).
- 이 맞춤은 **방금 서버에서 받은 값일 때만** 한다(`refetchOnMount: 'always'` + 받는 중에는 건너뜀). 캐시에 남은 옛 값(예: 반려 현황)으로 되돌리면, 다시 신청한 직후 심사 중 화면이 반려로 튕긴다.

## 관리자 2단계 인증 (TOTP)

`/admin/*`은 비밀번호 로그인 말고도 인증 앱(구글 OTP, Authy 등)의 6자리 코드까지 마쳐야 열린다. `features/admin/AdminMfaGate`가 관리자 화면의 문이다(라우터에서 `admin/*`를 감싼다).

- **상태는 서버에 물어서 안다.** 관리자 API(`GET /api/admin/verifications?size=1`)를 한 번 불러 보고 `MFA_SETUP_REQUIRED`면 등록 화면, `MFA_REQUIRED`면 코드 입력 화면, 성공이면 안쪽 화면을 연다(`useMfaState`). 토큰의 표시를 읽어 짐작하지 않는다: 서버가 요청마다 DB로 판단하므로(운영자가 등록을 초기화하면 받아 둔 토큰도 막힌다) 서버의 답이 진실이다. 10분마다 다시 확인하고, 안쪽 화면의 요청이 중간에 `MFA_REQUIRED`로 거절되면(12시간이 지났을 때 등) 코드 입력 화면으로 돌려보낸다.
- **등록(처음 한 번)**: `POST /api/auth/mfa/setup`으로 비밀키를 받아 **QR**(`QrCode`)과 직접 입력용 키를 보여 주고, 앱의 코드를 `POST /api/auth/mfa/enable`로 보내 마친다. **QR은 이 브라우저 안에서 그린다**(비밀키가 든 주소를 외부 QR 서비스에 보내지 않는다, `qrcode-generator` 사용). 등록 시작은 서버의 비밀키를 새로 만드는 요청이라 **한 번만** 나가야 한다: 조회로 한 번만 요청하고 취소 신호를 연결하지 않는다(개발 모드에서 화면이 한 번 지워졌다 그려질 때 두 번 나가면 앱의 키와 서버의 키가 어긋난다).
- **로그인마다**: 코드 입력 화면에서 `POST /api/auth/mfa/verify`.
- `enable`/`verify`가 성공하면 받은 **새 Access 토큰으로 바꿔 쓴다**(`api.session.set`). 인증 표시는 이 토큰에 담긴다. 틀린 코드(`INVALID_MFA_CODE`)는 칸에 보이고 비워지며, 여러 번 틀려 잠기면(`MFA_LOCKED`) 안내한다.

## 관리자 인증 심사

`/admin`은 `/admin/verifications`(심사 목록)로 간다. 2단계 인증을 마친 관리자만 들어온다.

- **목록**(`VerificationListPage`): 상태 탭(심사 대기·승인·반려)과 쪽 이동. 상태와 쪽은 **주소에 담겨**(`?status=APPROVED&page=2`, 쪽은 1부터) 새로고침·뒤로 가기에서도 유지된다. 오래된 신청부터 보여 주고, 탭에 돌아올 때마다 새로 받는다(다른 관리자도 처리하므로).
- **상세**(`VerificationDetailPage`): 신청 정보(신청자, 이메일, 학교, 학적 상태, 계정 상태)와 증명서를 넓은 화면에서는 **나란히**, 좁은 화면에서는 위아래로 보여 준다.
- **증명서 뷰어**(`DocumentViewer`): **누를 때만** 열람 링크를 받는다. 서버가 링크를 줄 때마다 열람 기록(관리자·IP·시각)을 남기므로 화면을 열 때 미리 받아 두지 않는다. 링크는 5분만 유효해서 만료되면 그림을 거두고 "다시 열기"를 보인다. **이미지**는 확대·축소(50~300%)와 90도 회전, **PDF**는 브라우저의 PDF 뷰어(iframe)를 쓴다(그 도구로 확대·회전). 파기된 증명서는 열 수 없다.
- **중복 경고**(`DuplicateWarning`): 내용이 같은 파일이 올라온 다른 신청을 보여 준다. **다른 회원이 같은 파일을 쓴 경우**는 빨갛게 강조한다. 경고일 뿐 승인·반려를 막지 않는다.
- **승인·반려**(`ReviewActions`): 확인 대화상자를 거친다. 반려는 사유 6종 중 하나를 고르고 설명을 적는다(**기타는 설명 필수**, 500자). 다른 관리자가 먼저 처리했으면(409) 알리고 최신 상태로 바꾼다. 처리가 끝나면 서버가 준 상세로 화면을 바꾸고 목록은 다시 받는다.
- 이미지 뷰어는 **영역 폭을 기준으로 크기를 정하므로**, 영역 폭이 안쪽 그림 크기를 따라 늘어나지 않게 해 두었다(`admin.css`의 `min-width: 0`, `minmax(0, 1fr)`). 이를 어기면 확대할 때마다 기준이 커져 걷잡을 수 없이 커진다.

## 알아둘 점

- **개발 서버는 5173 포트에서만 뜬다.** 백엔드가 `http://localhost:5173`만 CORS로 허용하기 때문이다. 포트가 이미 쓰이고 있으면 다른 포트로 넘어가지 않고 바로 실패한다 (조용히 5174로 뜨면 로그인이 막힌다).
- 백엔드는 로그인 쿠키(Refresh 토큰)를 주고받으므로 API 요청은 `credentials: 'include'`로 보낸다. 쿠키가 `SameSite=Strict`라서 `localhost`로 접속해야 한다 (`127.0.0.1`로 열면 쿠키가 전송되지 않는다).
- **린트는 oxlint를 쓴다.** 최신 Vite 템플릿의 기본 도구이고, 이 프로젝트가 쓰는 TypeScript 7을 typescript-eslint가 아직 지원하지 않기 때문이다 (지원 범위가 6.1 미만). 훅 규칙, 접근성(`jsx-a11y`) 규칙을 켜 두었다.
- 로고·파비콘 사용 규칙은 [docs/brand.md](docs/brand.md).
