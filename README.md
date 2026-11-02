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

| 이름                | 설명                                                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | 백엔드 API 주소 (끝 슬래시 없이). **개발**에서는 비워 두면 `http://localhost:8080`. **운영 빌드**에서는 반드시 지정해야 하며, 없거나 형식이 틀리면 앱이 시작할 때 이유와 함께 오류를 낸다 |

값은 `import.meta.env`를 직접 읽지 말고 `@/shared/config/env`의 `env`로 가져온다.

## 폴더 구조

```
src/
├── app/          앱 골격: 라우터(router.tsx), 화면 주소(paths.ts), 공통 틀(RootLayout.tsx)
├── pages/        화면 하나당 파일 하나 (지금은 자리표시 화면)
├── shared/       여러 화면이 함께 쓰는 코드
│   ├── config/   환경변수
│   ├── theme/    학교 컬러 테마 (SchoolTheme, 글자색 대비 계산)
│   └── ui/       공통 컴포넌트 (Button, TextField, Modal, Toast, Spinner)
├── styles/       디자인 토큰(tokens.css)과 기본 스타일(base.css)
├── assets/brand/ 로고 SVG (사용 규칙은 docs/brand.md)
└── test/         테스트 공통 설정
```

`@/`는 `src/`를 가리킨다 (`import { env } from '@/shared/config/env'`). 바꿀 때는 `vite.config.ts`의 `alias`와 `tsconfig.app.json`의 `paths`를 함께 고친다.

## 화면 주소

주소 문자열은 직접 쓰지 않고 `@/app/paths`에서 가져온다. 접근 제한(비회원 / 인증 전 / 인증 완료 / 관리자)은 라우트 가드 이슈에서 이 구조 위에 더한다.

| 주소                | 화면             |
| ------------------- | ---------------- |
| `/`                 | 랜딩             |
| `/login`, `/signup` | 로그인, 회원가입 |
| `/onboarding`       | 학적 인증        |
| `/lobby`            | 로비             |
| `/game/:gameId`     | 게임             |
| `/ranking`          | 랭킹             |
| `/me`               | 마이페이지       |
| `/admin/*`          | 관리자           |
| 그 밖               | 404 안내         |

## 디자인 시스템

- **값은 토큰으로만 쓴다.** 색·글꼴·간격·모양은 `src/styles/tokens.css`의 변수(`var(--space-4)` 등)로 정하고, 컴포넌트 CSS(`src/shared/ui/ui.css`)에 값을 직접 쓰지 않는다. 클래스 이름은 `ub-` 접두사.
- **학교 컬러**: 학교 컬러가 필요한 화면은 `<SchoolTheme primaryColor={university.primaryColor}>`로 감싼다. `--school-primary`(주 버튼 등), `--school-on-primary`(그 위 글자색), `--school-primary-soft`(옅은 배경)가 바뀐다. 글자색은 흰색·남색·검정 중 **대비 4.5:1 이상**이 되는 쪽이 자동으로 정해진다. 감싸지 않으면 브랜드 주홍을 쓴다.
- 컴포넌트는 `@/shared/ui`에서 가져온다. 토스트는 앱 최상단(`RootLayout`)에 `ToastProvider`가 있어 어디서든 `useToast().show('메시지', 'success' | 'error' | 'info')`로 쓴다.
- **모바일 우선**: 기본 스타일이 모바일 기준이고 `40rem`(640px) 이상에서 넓게 조정한다. 버튼·입력은 터치하기 편한 최소 높이(2.75rem)를 지키고, 입력 글자는 16px 이상(iOS 확대 방지).
- 화면 본문은 `<main className="ub-page">`(넓은 화면 최대 64rem), 가입·로그인처럼 좁은 화면은 `ub-page ub-page--narrow`.

## 알아둘 점

- **개발 서버는 5173 포트에서만 뜬다.** 백엔드가 `http://localhost:5173`만 CORS로 허용하기 때문이다. 포트가 이미 쓰이고 있으면 다른 포트로 넘어가지 않고 바로 실패한다 (조용히 5174로 뜨면 로그인이 막힌다).
- 백엔드는 로그인 쿠키(Refresh 토큰)를 주고받으므로 API 요청은 `credentials: 'include'`로 보낸다. 쿠키가 `SameSite=Strict`라서 `localhost`로 접속해야 한다 (`127.0.0.1`로 열면 쿠키가 전송되지 않는다).
- **린트는 oxlint를 쓴다.** 최신 Vite 템플릿의 기본 도구이고, 이 프로젝트가 쓰는 TypeScript 7을 typescript-eslint가 아직 지원하지 않기 때문이다 (지원 범위가 6.1 미만). 훅 규칙, 접근성(`jsx-a11y`) 규칙을 켜 두었다.
- 로고·파비콘 사용 규칙은 [docs/brand.md](docs/brand.md).
