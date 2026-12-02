# 학적 인증 화면 디자인 적용 계획 (#53)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학적 인증 5화면(약관 동의, 학교·학적 상태, 증명서 올리기, 심사 중, 반려)을 승인된 과잠·와펜 시안과 같게 만든다.

**Architecture:** 각 화면이 자기 머리(`JacketHeader`)를 그리고 `/onboarding` 라우트에 `ownHeader`를 준다. 머리와 4단계 표시는 얇은 `OnboardingHeader`로 한 곳에서 만든다. 신청 중에는 고른 학교의 색, 심사 중·반려에서는 공개 학교 검색 결과에서 학교 번호로 찾은 색을 쓴다(못 찾으면 남색). 밝은 학교 색에서도 테두리·진행 막대가 보이도록 `--school-accent` 변수를 더한다. 서버는 바꾸지 않는다.

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest, React Router 8, TanStack Query, oxlint, prettier

**Spec:** `docs/superpowers/specs/2026-12-01-design-apply-design.md` (5절 ③, 4절, 6절)

**기준 시안:** 디자인 캔버스 `Onboarding` 보드 5화면(① 약관 ② 학교 ③ 증명서 ④ 심사 중 ⑤ 반려), 와펜은 `Kit`

## 계획 단계에서 정한 것 (검토 부탁)

시안과 설계 문서가 다르거나 시안이 비워 둔 곳을 이렇게 정했다. 다르면 실행 전에 알려 달라.

1. **반려 화면의 머리는 학교 색이다.** 시안 ⑤는 남색이지만, 설계 문서 5절 ③과 이슈는 "심사 중·반려의 학교 색은 학교 번호로 찾기"라고 했다. 설계 문서를 따른다. 못 찾으면 남색이라 시안과 같다.
2. **학적 상태 선택은 라디오를 유지**하고 모양만 시안의 세 칸 버튼처럼 만든다(시안은 `aria-pressed` 버튼). 키보드·화면낭독기 동작을 바꾸지 않기 위해서다.
3. **학교 검색칸의 라벨·도움말은 유지**한다(시안은 자리표시 글만 있다). 증명서 안내 상자의 본문과 "증명서 수집·이용 안내" 링크도 유지하고 모양만 시안의 노란 상자로 바꾼다(시안 문장은 줄여 놓았다).
4. **심사 중 문구**: 시안의 "승인되면 와펜이 완성돼요."와 머리 아래 "결과가 나오면 이 화면이 자동으로 바뀌어요."를 시안대로 나눠 적용한다. 반려 머리의 "서류를 고쳐 다시 신청할 수 있어요."도 적용한다. 반려 사유 문구는 그대로다.
5. **시안의 예시 값**(`[학교 이름]`, `마스코트 [이름]`, `[메모]`, 샘플 학교)은 앱에 넣지 않고 서버 값을 쓴다.
6. 심사 중·반려에서 학교 색을 찾는 동안(보통 0.1초 안쪽)은 남색 머리로 먼저 보이고, 찾으면 학교 색으로 바뀐다. 찾을 때까지 화면을 막지 않는다(실패해도 화면이 정상이어야 하므로).

## Global Constraints

- 색은 `tokens.css` 변수로만 쓴다. 새 토큰은 `tokens.test.ts`에 대비 조건을 더한다.
- **동작은 그대로**다: 약관 동의 흐름(INVALID_CONSENT·CONSENT_REQUIRED 처리), 학교 검색(250ms 디바운스), 업로드·재시도·취소·삭제, 신청 오류 처리, 30초 확인, 승인되면 로비로 이동. 기존 테스트는 **문구가 시안대로 바뀐 곳만** 고친다.
- 문구는 시안의 **제목·버튼**을 적용한다. 약관 본문, 서버 오류 문구, 입력 검증 문구, 반려 사유 설명은 바꾸지 않는다. 브라우저 탭 `<title>`은 그대로 둔다.
- 화면 제목(h1)은 머리 안에 있고, 화면마다 h1 하나, "윱놀이 홈" 링크 하나. 로딩·오류 상태에도 머리가 있고 두 개가 되지 않는다.
- 학교 색 위의 글자색은 `readableTextOn`(4.5:1), 흰 바탕 위의 테두리·진행 표시는 `--school-accent`(3:1)가 정한다.
- 서버가 주는 긴 이름(학교·마스코트·메모)은 띄어쓰기가 없어도 칸 안에서 줄을 바꾼다.
- 주홍 위 흰 글자는 19px 이상 굵은 글씨만. 이 PR의 주요 버튼은 남색·학교 색(`primary`)이다.
- 새 의존성을 더하지 않는다. 배포 빌드 첫 화면의 글꼴은 600,000바이트 이하(#52 기준 491,016).
- 커밋 메시지는 한국어, 끝에 `(#53)`, attribution 줄 없음. 검사와 커밋은 `if npm run check; then git commit …; fi`로 묶는다.

## Review Focus

1. **신청한 학교의 색을 못 찾거나 조회가 실패할 때**(100곳 밖, 학교 삭제, 서버 오류): 남색 머리, 학교 이름 첫 글자 와펜, 요약·버튼은 정상. → Task 3, 4
2. **아주 밝은 학교 색**(예: `#FFD400`): 머리 글자, 점선 와펜, 선택한 학교 칸, 진행 막대가 모두 보여야 한다. → Task 1(테스트), 5, 6(측정)
3. **360px에서 띄어쓰기 없는 긴 학교·마스코트 이름**: 학교 칸, 증명서 안내, 심사 요약, 반려 문장이 넘치지 않는다. → Task 7
4. **로딩·오류 화면**(약관 확인 중, 현황을 못 받음): 머리가 하나이고 사라지지 않는다. → Task 2
5. **320px의 4단계 표시**: 네 칸 이름이 줄바꿈·넘침 없이 들어가고 현재 단계가 알려진다. → Task 2(테스트), 7(측정)

## File Structure

| 파일 | 책임 |
| --- | --- |
| `src/shared/theme/schoolColor.ts` | `accentOnWhite`, `schoolThemeVars`에 `--school-accent` |
| `src/styles/tokens.css`, `tokens.test.ts` | `--school-accent` 기본값, 노란 안내 상자 색 |
| `src/shared/ui/SchoolPatch.tsx`, `patch.css` | 점선 와펜이 accent를 따름 |
| `src/features/onboarding/OnboardingHeader.tsx` (새) | 머리 + 4단계 표시 + 학교 색 |
| `src/features/onboarding/useSubmittedSchool.ts` (새) | 신청한 학교의 색·약칭 찾기 |
| `src/pages/OnboardingPage.tsx`, `src/app/router.tsx` | 로딩·오류 머리, `ownHeader` |
| `src/features/consent/ConsentStep.tsx`, `consentStep.css` (새) | 약관 단계 머리와 카드 |
| `src/features/onboarding/{SchoolStep,UploadStep,ReviewPendingScreen,RejectedScreen}.tsx`, `onboarding.css` | 단계별 머리와 본문 모양 |
| `README.md`, 설계 문서 | 공통 머리가 남은 곳 정정, "승인 전"·500 표기 정정 |

## 준비

- [ ] `git checkout main && git pull && git checkout -b feat/design-onboarding`(이미 만들었으면 건너뜀)
- [ ] `npm ci && npm run check` 통과, 테스트 개수를 적는다(시작 기준 367개).
- [ ] 이 계획을 커밋한다: `docs: 학적 인증 화면 디자인 적용 계획 (#53)`

---

### Task 1: 밝은 학교 색에서도 보이는 강조색

**Files:** Modify `src/shared/theme/schoolColor.ts`, `src/styles/tokens.css`, `src/shared/ui/SchoolPatch.tsx` · Test `src/shared/theme/schoolColor.test.ts`, `src/shared/ui/schoolPatch.test.tsx`, `src/styles/tokens.test.ts`

**Interfaces:** Produces: `accentOnWhite(color: string): string`(흰색과 3:1 이상이면 그 색, 아니면 남색 `#14213d`; `#RRGGBB`가 아니면 남색), CSS 변수 `--school-accent`(기본 `var(--color-navy)`, `schoolThemeVars`가 학교 색이면 `accentOnWhite` 값으로 덮어씀).

- [ ] **Step 1: 실패하는 테스트**
  - `schoolColor.test.ts`: `accentOnWhite('#C1272D')`는 `'#C1272D'`(그대로), `accentOnWhite('#ffd400')`는 `'#14213d'`, `accentOnWhite('red')`는 `'#14213d'`. `schoolThemeVars('#ffd400')`의 `--school-accent`는 `'#14213d'`, `schoolThemeVars('#C1272D')`의 `--school-accent`는 `'#C1272D'`.
  - `schoolPatch.test.tsx`: `variant="pending"`에 `color="#ffd400"`이면 `toHaveStyle({ borderColor: '#14213d', color: '#14213d' })`(테두리가 흰 바탕에서 안 보이는 노랑이면 안 된다), `#C1272D`면 테두리·글자 모두 그 색.
  - `tokens.test.ts`: `['--school-accent', '--color-surface', 3]`을 대비 표에 더한다.
- [ ] **Step 2:** `npx vitest run src/shared src/styles` → FAIL(함수 없음, 테두리가 노랑)
- [ ] **Step 3:** `accentOnWhite`는 `contrastRatio(color, '#ffffff') >= 3`이면 그 색(입력 그대로), 아니면 남색. `SchoolPatch`의 `pending`은 테두리와 글자 모두 `accentOnWhite(school)`을 쓴다. `tokens.css`에 `--school-accent: var(--color-navy);`를 학교 테마 묶음에 더한다.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `feat: 밝은 학교 색에서도 보이는 강조색을 더함 (#53)`

---

### Task 2: 학적 인증 화면마다 자기 머리와 4단계 표시

**Files:** Create `src/features/onboarding/OnboardingHeader.tsx` · Modify `src/pages/OnboardingPage.tsx`, `src/app/router.tsx`, `src/features/consent/ConsentStep.tsx`, `src/features/onboarding/{SchoolStep,UploadStep,ReviewPendingScreen,RejectedScreen}.tsx`, `src/features/onboarding/onboarding.css` · Test `src/features/consent/consent.test.tsx`, `src/features/onboarding/{schoolStep,uploadStep,reapply,reviewStatus}.test.tsx`, `src/app/RouteGuard.test.tsx`

**Interfaces:** Consumes: `JacketHeader`(`title`, `steps`, `schoolColor`, `children`). Produces: `OnboardingHeader({ title: string; step?: 0 | 1 | 2 | 3; schoolColor?: string; children?: ReactNode })` — `step`이 있으면 라벨 `['약관', '학교', '증명서', '심사']`의 4단계 표시(`current = step`)를 그린다. `/onboarding` 라우트에 `handle: ownHeader`.

화면별 머리(이 단계에서는 심사 중·반려는 남색, 색은 Task 3):

| 화면 | 제목 | step | 색 |
| --- | --- | --- | --- |
| 약관 | 약관에 동의해 주세요 | 0 | 남색 |
| 학교·학적 상태 | 어느 학교 대표인가요? | 1 | 고른 학교(없으면 남색) |
| 증명서 올리기 | 증명서를 올려 주세요 | 2 | 고른 학교 |
| 심사 중 | 심사 중이에요 | 3 | 남색 |
| 반려 | 인증이 반려되었어요 (+ 머리 아래 "서류를 고쳐 다시 신청할 수 있어요.") | 없음 | 남색 |
| 약관 현황·심사 현황을 못 받음 | 학적 인증 / 심사 중이에요 / 인증이 반려되었어요 (지금 제목 그대로) | 없음 | 남색 |
| 확인 중 | (제목 없음) | 없음 | 남색 |

- [ ] **Step 1: 실패하는 테스트**
  - 기존 테스트의 제목 기대값을 새 제목으로 고친다(`약관 동의`→`약관에 동의해 주세요`, `학교와 학적 상태`→`어느 학교 대표인가요?`, `증명서 올리기`→`증명서를 올려 주세요`). 본문 안에서 제목을 찾던 곳은 머리(`banner`) 안에서 찾는다. 옛 제목이 "없다"고 확인하던 곳(`queryByText('약관 동의')`)은 새 제목으로 바꿔야 의미가 남는다.
  - 추가(`consent.test.tsx`, `schoolStep.test.tsx`, `uploadStep.test.tsx`, `reviewStatus.test.tsx`에 각각):

```tsx
it('약관 단계의 머리: 제목, 4단계 중 1단계, 홈 링크 하나', async () => {
  openOnboarding(status(false));
  const banner = await screen.findByRole('banner');

  expect(within(banner).getByRole('heading', { level: 1, name: '약관에 동의해 주세요' })).toBeInTheDocument();
  expect(within(banner).getByRole('list', { name: '4단계 중 1단계' })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
});

it('학교를 고르면 머리가 그 학교 색이 된다', async () => {
  openSchoolStep();
  expect(await screen.findByRole('banner')).not.toHaveClass('ub-jacket--school');

  await userEvent.click(await screen.findByLabelText(/샘플대학교 한울/));

  expect(screen.getByRole('banner')).toHaveClass('ub-jacket--school');
});
```

  같은 방식으로: 학교 단계 `4단계 중 2단계`, 증명서 단계 `4단계 중 3단계`+학교 색 클래스, 심사 중 `4단계 중 4단계`, 반려는 단계 목록 없음(`queryByRole('list', { name: /단계 중/ })` 없음)과 머리 아래 문구.
  - 로딩·오류(Review Focus 4): 동의 현황 요청이 끝나지 않는 동안(`new Promise(() => {})`)에도 "윱놀이 홈" 링크가 정확히 하나. 동의 현황 조회가 실패하면 머리의 h1은 `학적 인증`, 링크 하나. 심사 현황 조회가 실패하면 h1은 `심사 중이에요`, 링크 하나.
  - `RouteGuard.test.tsx`: "공통 머리를 쓰는 화면은 복원하는 동안 머리가 두 개가 되지 않는다"의 주소를 `/admin/verifications`로 바꾼다(`/onboarding`은 이제 자기 머리 화면이다).
- [ ] **Step 2:** `npx vitest run src/features src/app` → FAIL(머리에 제목·단계 없음, 공통 머리가 두 개)
- [ ] **Step 3:** `OnboardingHeader`를 만든다(제목, `step`이 있으면 `steps`, `schoolColor`, `children`). 각 화면의 `<h1>`을 지우고 `OnboardingHeader`를 `<main>` 앞에 둔다. 확인 중 화면은 `<><JacketHeader /><LoadingScreen /></>`. `router.tsx`의 `onboarding`에 `handle: ownHeader`. `SchoolStep`은 고른 학교의 `primaryColor`를, `UploadStep`은 `selection.school.primaryColor`를 머리에 준다. 반려의 머리 아래 문구는 `OnboardingHeader`의 `children`으로 넣고 `onboarding.css`에 `.onb-header-note { margin: 0; font-size: var(--text-sm); }`.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `feat: 학적 인증 화면마다 과잠 머리와 4단계 표시 (#53)`

---

### Task 3: 심사 중·반려의 학교 색 찾기

**Files:** Create `src/features/onboarding/useSubmittedSchool.ts` · Modify `src/features/onboarding/{ReviewPendingScreen,RejectedScreen}.tsx` · Test `src/features/onboarding/reviewStatus.test.tsx`

**Interfaces:** Consumes: `University`와 `useUniversitySearch`가 쓰는 쿼리 키·요청(`GET /api/universities`, `query: { query: 학교 이름 }`, 로그인 없이). Produces: `useSubmittedSchool(request: { universityId: number; universityName: string } | null | undefined): University | undefined` — `universityName`으로 검색한 결과에서 `id === universityId`인 학교. 요청이 없거나 못 찾거나 조회가 실패하면 `undefined`(오류를 던지지 않는다).

- [ ] **Step 1: 실패하는 테스트**(`reviewStatus.test.tsx`의 `mockServer`가 `/api/universities`를 주문대로 돌려주게 확장)
  - 심사 중: 학교 검색 결과에 같은 이름을 담은 **다른 학교(id 9)가 먼저** 오고 id 1(색 `#C1272D`)이 뒤에 와도, 머리가 id 1의 색이다: `banner`가 `ub-jacket--school`이고 `banner.style.getPropertyValue('--school-primary')`가 `#C1272D`.
  - 요청한 쿼리: `get`이 `'/api/universities'`와 `expect.objectContaining({ auth: false, query: { query: '샘플대학교 한울' } })`로 불렸다.
  - 못 찾을 때(결과 `[]`)와 조회 실패(`ApiError`) 둘 다: 머리는 `ub-jacket--school`이 아니고, 요약(학교·학적 상태·신청한 때)과 "결과 확인하기" 버튼이 정상이다(Review Focus 1).
  - 반려: 같은 세 경우(찾음·못 찾음·실패)에서 머리 색, 반려 사유와 "다시 신청하기"가 정상이다.
  - 신청 기록이 없는 심사 중(`request: null`)에서는 학교 검색을 부르지 않는다.
- [ ] **Step 2:** `npx vitest run src/features/onboarding` → FAIL
- [ ] **Step 3:** `useSubmittedSchool`은 `useQuery`로 `useUniversitySearch(name)`과 같은 `queryKey`(`['universities', 'search', name]`)·같은 요청을 쓰고(캐시를 공유), `enabled: Boolean(name)`, `select`로 `id`가 같은 학교를 고른다. 화면은 `OnboardingHeader schoolColor={school?.primaryColor}`와 본문 `SchoolTheme`에 그 색을 준다.
- [ ] **Step 4:** `npm run check` 통과 → 커밋 `feat: 심사 중·반려 화면에 신청한 학교의 색 적용 (#53)`

---

### Task 4: 심사 중·반려 본문

**Files:** Modify `src/features/onboarding/{ReviewPendingScreen,RejectedScreen}.tsx`, `onboarding.css` · Test `src/features/onboarding/reviewStatus.test.tsx`

**Interfaces:** Consumes: Task 1의 `SchoolPatch variant="pending"`, Task 3의 `useSubmittedSchool`.

- [ ] **Step 1: 실패하는 테스트**
  - 심사 중: 점선 와펜이 그림으로 알려진다 — 학교를 찾았을 때 `getByRole('img', { name: '아직 박음질하기 전인 한울 와펜' })`(약칭 `shortName`), 못 찾았을 때 `…샘플대학교 한울 와펜`이고 글자는 이름의 첫 글자 `샘`. 문구 `승인되면 와펜이 완성돼요.`와 `결과가 나오면 이 화면이 자동으로 바뀌어요.`, 규칙 링크(`윷놀이 규칙`, `/#landing-rules`)는 그대로. 기존 `24시간 안에`(`strong`) 기대는 유지.
  - 반려: 반려 사유 문구, 관리자 메모, "다시 신청하기"는 그대로(`reviewStatus.test`의 기존 기대 유지).
- [ ] **Step 2:** FAIL(와펜·문구 없음)
- [ ] **Step 3:** 심사 중: 가운데에 큰 점선 와펜(`className="onb-pending-patch"`, `--patch-size: 9.25rem`), 문구를 시안대로 나눠 쓴다. 학교 이름·학적 상태·신청한 때 요약은 흰 카드(줄 사이 구분선, 값은 오른쪽 정렬, 긴 값은 줄바꿈). 반려: 사유 상자는 `--color-danger-soft` 바탕에 `--color-danger` 2px 테두리(역할 `note` 유지), "다시 신청하기"는 가득 찬 `primary`. 본문 전체를 `SchoolTheme`로 감싼다.
- [ ] **Step 4:** 이 단계의 모양(와펜 크기, 카드, 사유 상자)은 jsdom이 못 그리므로 **Task 7의 실화면 측정**으로 확인한다. `npm run check` 통과 → 커밋 `feat: 심사 중·반려 화면 본문에 시안 적용 (#53)`

---

### Task 5: 약관·학교·학적 상태 본문 모양

**Files:** Create `src/features/consent/consentStep.css` · Modify `src/features/consent/ConsentStep.tsx`, `src/features/onboarding/SchoolStep.tsx`, `onboarding.css`

- [ ] **Step 1: 바꾸기 전 측정**: 배포 빌드(`VITE_API_BASE_URL=http://localhost:8080 npm run build` 후 `npm run preview -- --port 5173`)와 로컬 백엔드로 약관·학교 단계를 열어 390px에서 시안과 대조해 다른 곳을 적는다.
- [ ] **Step 2: 약관**: "전체 동의"는 흰 카드 하나, 세 필수 항목은 구분선이 있는 흰 카드 하나(`ConsentStep`의 마크업만 카드로 감싼다. 동작·접근 이름은 그대로). 안내 글은 옅은 글자, 버튼은 아래쪽에 붙고 가득 찬 `primary`.
- [ ] **Step 3: 학교**: 학교 칸은 흰 카드(높이 4rem 안팎, 40px 와펜 또는 마스코트, 이름은 굵게, 마스코트 이름은 옅게). 고른 칸은 **3px `--school-accent` 테두리 + `--school-primary-soft` 바탕**, 라디오의 `accent-color`도 `--school-accent`. 학적 상태 세 칸은 한 줄 3등분 버튼 모양이고 고른 칸은 `--school-primary` 바탕에 `--school-on-primary` 글자(라디오 입력은 눈에만 숨기되 키보드 초점은 칸 테두리로 보인다). 학교 이름·마스코트 이름은 `min-width: 0; overflow-wrap: anywhere`를 유지한다.
- [ ] **Step 4: 실화면 확인**(Task 7의 측정표를 이 두 화면에 먼저 적용): 학교를 고르면 머리·고른 칸·학적 상태 선택·버튼이 학교 색으로 바뀐다. **밝은 학교 색**은 개발 서버에서 `fetch`가 돌려주는 학교 하나의 `primaryColor`를 `#FFD400`으로 바꿔 보고, 고른 칸 테두리가 남색인지, 머리 글자·초점 테두리가 보이는지 측정한다. 40px 와펜에 넓은 글자(예: `W`, `쀍`)가 들어갈 때 안쪽 점선과 겹치면 `.onb-school .ub-patch`의 `--patch-size`는 그대로 두고 글자 크기만 줄인다.
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 약관·학교·학적 상태 본문에 시안 적용 (#53)`

---

### Task 6: 증명서 올리기 본문 모양

**Files:** Modify `src/styles/tokens.css`, `src/styles/tokens.test.ts`, `src/features/onboarding/UploadStep.tsx`, `onboarding.css`

**Interfaces:** Produces: 토큰 `--color-warning`(`#b07a0b`), `--color-warning-soft`(`#fff4d6`).

- [ ] **Step 1: 실패하는 테스트**(`tokens.test.ts`): `--color-warning`/`--color-warning-soft` 테두리 대비 3:1 이상, `--color-text`/`--color-warning-soft` 4.5:1 이상. → FAIL(토큰 없음) → 토큰을 더한다.
- [ ] **Step 2:** 개인정보 안내 상자(`.onb-notice`)를 노란 상자로(`--color-warning-soft` 바탕, 2px `--color-warning` 테두리). 문장·링크는 그대로. 반려 사유 상자는 Task 4의 위험색 클래스로 나눈다(`onb-notice--danger`).
- [ ] **Step 3:** 파일 선택은 점선 테두리(2.5px 남색) 흰 상자 안에 "파일 선택" 보조 버튼과 안내 글을 가운데로 둔다(`UploadStep` 마크업만 감싼다. `input`·버튼·`aria` 그대로). 파일 줄은 흰 카드(이름·크기, 오른쪽에 삭제·취소·다시 시도). 진행 막대는 `progress`의 모양만 꾸미고 색은 `--school-accent`, 올리기 완료 글자는 `--color-success`. "인증 신청하기"는 가득 찬 `primary`, 아래 설명 글은 가운데, "이전"은 보조 버튼.
- [ ] **Step 4: 실화면 확인**: 파일 3개(성공·진행 중·실패)와 5개 초과 오류를 열어 시안 ③과 대조한다. 밝은 학교 색에서 진행 막대가 보이는지 측정한다.
- [ ] **Step 5:** `npm run check` 통과 → 커밋 `feat: 증명서 올리기 본문에 시안 적용 (#53)`

---

### Task 7: 마무리 확인과 문서

**Files:** Modify `README.md`, `docs/superpowers/specs/2026-12-01-design-apply-design.md`

- [ ] **Step 1: 문서**: README의 디자인 시스템 절에서 "공통 머리가 남은 곳은 학적 인증과 관리자 화면"을 **관리자 화면만**으로 고친다. `OnboardingHeader`, `--school-accent`, 심사 중·반려의 학교 색 찾기(공개 학교 검색, 서버 변경 없음)를 짧게 적는다. 설계 문서 맨 위 "상태: 승인 전"을 "승인됨(2026-12-01)"로, 글꼴 두께 표기를 실제 값(`400·700`)으로 고친다.
- [ ] **Step 2: 실화면 측정**(배포 빌드 + 로컬 백엔드, 휴대폰 폭 390px·320px·360px와 1280px). 서버 상태가 필요한 심사 중·반려 화면은 로컬 백엔드에서 실제로 신청해 보고, 반려는 DB를 건드리지 않고 `fetch` 응답을 바꿔 확인한다(확인한 방법을 PR에 적는다). 각 화면에서 잰다:
  - 가로 넘침 없음(`scrollWidth <= clientWidth`), h1 하나, "윱놀이 홈" 링크 하나
  - 4단계 표시 네 칸이 320px에서 줄바꿈·넘침 없이 들어가고 `aria-current`가 현재 칸
  - 띄어쓰기 없는 60자 학교·마스코트 이름(개발 서버 응답을 바꿔서)이 학교 칸·심사 요약에서 칸 안에 들어감, 반려 메모 줄바꿈
  - 키보드 이동: 머리 로고(흰색 초점), 학교 칸·학적 상태 칸(남색), 버튼
  - 신청 흐름 전체: 가입 → 약관 → 학교 → 증명서 → 심사 중 → 학교 색이 심사 중까지 이어지는지
  - 학교 색 조회를 막았을 때(백엔드 학교 검색만 실패) 심사 중이 남색 머리로 정상인지
  - 배포 빌드 첫 화면 글꼴 합계 ≤ 600,000바이트, CSS gzip 크기
- [ ] **Step 3:** 확인용 계정·동의·신청·토큰을 지우고, 서버를 끄고, `launch.json`을 되돌린다. `npm run check` 통과 → 커밋 `docs: 학적 인증 디자인 적용 문서 정리 (#53)`
