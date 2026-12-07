# 학교 표시를 마스코트에서 심볼로 바꾸기 계획 (#59)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 학교 선택과 첫 화면에서 마스코트 대신 학교 심볼을 보여 주고, 심볼이 없거나 못 불러오면 학교 색 와펜을 보여 준다.

**Architecture:** 학교 그림은 지금처럼 `SchoolBadge` 한 곳이 정한다. 서버의 `symbolUrl`(API 서버 기준 경로) 앞에 `env.apiBaseUrl`을 붙여 `<img>`로 보여 준다. 첫 화면의 "참여 학교"는 이름 카드 목록에서 "참여 학교 N곳"과 심볼 격자로 바뀐다. 서버는 바꾸지 않는다(backend#87에서 끝났다).

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest + Testing Library, TanStack Query, oxlint, prettier

**Spec:** `../ubnori-backend/docs/superpowers/specs/2026-12-07-school-symbol-design.md` (4.4절, 5절)

## 계획 단계에서 정한 것 (검토 부탁)

1. **심볼 틀은 원이 아니라 흰 바탕의 모서리만 살짝 둥근 네모**다. 지금 배지처럼 원으로 자르면 139개 중 117개가 조금이라도 잘리고, 65개는 1% 넘게, 최대 27%(경상국립대)가 잘린다(받은 PNG를 재 봤다). 여백과 모서리 반지름을 같게 해서 그림은 한 픽셀도 잘리지 않는다. 와펜은 지금처럼 원이다.
2. **첫 화면의 "마스코트 말" 문구 2곳을 "심볼 말"로** 바꾼다(규칙·특징 구역). 말을 심볼로 하기로 했으니 지금 문구는 틀린 말이 된다.
3. 프런트의 `University` 타입에서 `mascot`을 뺀다. 서버는 계속 보내지만 쓰는 화면이 없다.
4. 첫 화면 격자에는 이름 글자가 없다(승인된 설계). 이름은 마우스를 올리면 뜨고 화면 낭독기가 읽지만, **휴대폰에서는 눈으로 이름을 볼 방법이 없다.**
5. 심볼 139개는 합쳐 8.3MB(개당 약 60KB)다. 화면에 가까워질 때만 받고(`loading="lazy"`) 서버가 하루 캐시를 준다. 파일을 줄이는 것은 백엔드 추출 도구의 일이라 이번 범위가 아니다.
6. 격자 칸은 2.75rem이다. 360px 화면에서는 계산상 6열 24줄(약 1,200px)이다. 안쪽 스크롤은 두지 않는다.

## Global Constraints

- **심볼 이미지와 원본 문서는 레포에 커밋하지 않는다**(공개 레포). 테스트는 주소 문자열만 쓴다. 확인용 스크린샷도 커밋하지 않는다.
- `symbolUrl`은 항상 `env.apiBaseUrl`을 앞에 붙여 쓴다. `symbolUrl`이 `null`이거나 없으면 와펜.
- 색·간격은 `tokens.css` 변수로만 쓴다. 새 의존성을 더하지 않는다.
- 학교 선택의 검색·고르기·학교 색 적용, 랜딩의 로딩·오류·"다시 시도"·빈 목록 동작과 문구는 그대로다.
- 커밋 메시지는 한국어, 끝에 `(#59)`, attribution 줄 없음. 검사와 커밋은 `if npm run check; then git commit …; fi`로 묶는다.
- 로컬 3306의 MySQL은 건드리지 않는다(compose MySQL은 3307).

## Review Focus

1. 네모·가로로 긴 심볼: 틀에 잘리거나 찌그러지지 않는다. → Task 1의 CSS 약속 테스트, Task 3의 직접 확인
2. 한 번 불러오기에 실패한 배지에 새 주소(`?v=`가 바뀜)가 들어오면 다시 시도한다. → Task 1
3. 이름 글자가 없는 격자에서 와펜 대체(샘플·차단 학교)도 학교 이름으로 읽히고 마우스를 올리면 보인다. → Task 2
4. 학교 선택의 라디오 이름이 학교 이름을 두 번 읽지 않는다. → Task 1
5. 360px 화면과 학교 142곳: 격자가 옆으로 넘치지 않고, 학교 선택 목록은 지금처럼 안에서 스크롤된다. → Task 3의 직접 확인

---

### Task 1: 심볼 배지와 마스코트 표시 제거

**Files:**
- Modify: `src/features/university/SchoolBadge.tsx`, `university.css`, `api.ts`
- Modify: `src/features/onboarding/SchoolStep.tsx`, `onboarding.css`
- Modify: `src/features/landing/SchoolsSection.tsx`, `landing.css` (마스코트 줄만)
- Modify: `src/shared/ui/SchoolPatch.tsx` (설명 주석만)
- Create: `src/features/university/schoolBadge.test.tsx`, `src/features/university/universityCss.test.ts`
- Test: `src/features/onboarding/schoolStep.test.tsx`, 학교 fixture가 있는 `landing.test.tsx`·`reapply.test.tsx`·`uploadStep.test.tsx`·`reviewStatus.test.tsx`

**Interfaces:**
- Produces: `University { id: number; name: string; shortName: string; primaryColor: string; symbolUrl: string | null }` (`Mascot` 타입은 삭제)
- Produces: `SchoolBadge({ school, labelled }: { school: University; labelled?: boolean })`. `labelled`(기본 `false`)면 그림·와펜이 학교 이름을 가진 `img`이고, 아니면 장식이다. 심볼 그림의 클래스는 `ub-school-badge ub-school-badge--symbol`.

- [ ] **Step 1: 실패하는 테스트 쓰기**

`schoolBadge.test.tsx`를 만들고, `landing.test.tsx`의 `describe('학교 배지')`는 지운다.

```tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { env } from '@/shared/config/env';
import type { University } from './api';
import { SchoolBadge } from './SchoolBadge';

const hanul: University = {
  id: 1,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: '/api/universities/1/symbol?v=0123456789ab',
};
const saebit: University = {
  id: 2,
  name: '샘플대학교 새빛',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};

describe('학교 배지', () => {
  it('심볼 주소 앞에 API 주소를 붙여 보여 준다', () => {
    render(<SchoolBadge school={hanul} labelled />);

    const image = screen.getByRole('img', { name: '샘플대학교 한울' });
    expect(image).toHaveAttribute('src', `${env.apiBaseUrl}${hanul.symbolUrl}`);
    expect(image).toHaveAttribute('loading', 'lazy');
  });

  it('이름이 옆에 있는 곳에서는 심볼을 장식으로 둔다', () => {
    const { container } = render(<SchoolBadge school={hanul} />);

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('심볼이 없으면 학교 색 와펜이고, labelled면 학교 이름으로 읽힌다', () => {
    render(<SchoolBadge school={saebit} labelled />);

    const patch = screen.getByRole('img', { name: '샘플대학교 새빛' });
    expect(patch).toHaveTextContent('새');
    expect(patch.style.background).not.toBe('');
  });

  it('못 불러오면 와펜으로 바뀌고, 주소가 바뀌면 다시 시도한다', () => {
    const { container, rerender } = render(<SchoolBadge school={hanul} labelled />);

    fireEvent.error(screen.getByRole('img'));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('한')).toBeInTheDocument();

    const symbolUrl = '/api/universities/1/symbol?v=ba9876543210';
    rerender(<SchoolBadge school={{ ...hanul, symbolUrl }} labelled />);
    expect(container.querySelector('img')).toHaveAttribute('src', `${env.apiBaseUrl}${symbolUrl}`);
  });
});
```

`universityCss.test.ts`: `onboardingCss.test.ts`의 `rule()` 도우미와 같은 방식으로 `university.css`를 읽는다.

```ts
describe('학교 배지 CSS의 약속', () => {
  // 원으로 자르면 대부분의 심볼이 잘린다. 여백이 모서리 반지름 이상이어야 그림이 잘리지 않는다.
  it('심볼은 흰 바탕에 통째로 놓고, 여백과 모서리 반지름이 같다', () => {
    const symbol = rule('.ub-school-badge--symbol');
    expect(symbol).toContain('object-fit: contain');
    expect(symbol).toContain('background: var(--color-white)');
    expect(symbol).toContain('padding: var(--space-1)');
    expect(symbol).toContain('border-radius: var(--space-1)');
  });
});
```

`schoolStep.test.tsx`: `hanul`의 `mascot`을 `symbolUrl: '/api/universities/1/symbol?v=0123456789ab'`로, `saebit`의 것을 `symbolUrl: null`로 바꾸고, 첫 테스트를 바꾼다.

```ts
it('참여 학교를 이름으로 고르게 하고 마스코트 줄은 없다', async () => {
  openSchoolStep();

  expect(await screen.findByRole('radio', { name: '샘플대학교 한울' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: '샘플대학교 새빛' })).toBeInTheDocument();
  expect(screen.queryByText(/마스코트/)).not.toBeInTheDocument();
});
```

나머지 fixture(`landing`·`reapply`·`uploadStep`·`reviewStatus`)는 `mascot`을 `symbolUrl`로 바꾼다. `landing.test.tsx`의 `schools`는 위 `hanul`·`saebit`과 같은 값이고, 첫 테스트의 `getByText('한울이')` 줄은 지운다.

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/university src/features/onboarding/schoolStep.test.tsx`
Expected: FAIL (심볼 `img`를 못 찾음, `.ub-school-badge--symbol` 규칙 없음, "마스코트" 글자가 있음)

- [ ] **Step 3: 구현**

- `api.ts`: `Mascot` 삭제, `symbolUrl: string | null` 추가(주석: API 서버 기준 경로). 검색 상한 주석 100개 → 300개.
- `SchoolBadge.tsx`: 주소는 `school.symbolUrl ? env.apiBaseUrl + school.symbolUrl : null`. 실패 상태는 참·거짓이 아니라 **실패한 주소**(`useState<string | null>`)로 들고, 지금 주소와 다를 때만 `<img>`를 그린다. `<img>`는 `alt={labelled ? school.name : ''}`, `loading="lazy"`, `decoding="async"`. 와펜은 `label={labelled ? school.name : undefined}`.
- `university.css`: `.ub-school-badge`의 `object-fit`을 빼고, 그 **아래에** 규칙을 더한다.

```css
/* 학교 심볼: 잘리지 않게 흰 바탕에 통째로 놓는다. 원 안쪽이 투명한 심볼이 있어 흰 바탕이 필요하다. */
.ub-school-badge--symbol {
  padding: var(--space-1);
  border-radius: var(--space-1);
  background: var(--color-white);
  object-fit: contain;
}
```

- `SchoolStep.tsx`: `onb-school__mascot` span 삭제. `onboarding.css`의 선택자에서도 빼고 `.onb-empty` 규칙은 남긴다.
- `SchoolsSection.tsx`: 마스코트 이름 span 삭제, `landing.css`의 `.landing-school__mascot` 삭제.
- `SchoolPatch.tsx`·`SchoolBadge.tsx`·`university.css`의 "마스코트" 주석을 "심볼"로 고친다.

- [ ] **Step 4: 통과 확인**

Run: `npm run check`
Expected: format·lint·typecheck·test·build 모두 통과

- [ ] **Step 5: 커밋**

```bash
if npm run check; then git add src && git commit -m "학교 배지를 마스코트 대신 학교 심볼로 바꾸기 (#59)"; fi
```

### Task 2: 첫 화면의 참여 학교를 개수와 심볼 격자로

**Files:**
- Modify: `src/features/landing/SchoolsSection.tsx`, `landing.css`
- Modify: `src/features/landing/RulesSection.tsx`, `FeaturesSection.tsx` (문구)
- Test: `src/features/landing/landing.test.tsx`

**Interfaces:**
- Consumes: Task 1의 `SchoolBadge({ school, labelled })`, `University.symbolUrl`

- [ ] **Step 1: 실패하는 테스트 쓰기**

`describe('참여 학교')`의 첫 테스트를 바꾼다.

```ts
it('학교 목록을 로그인 없이 부르고 개수와 심볼 격자를 보여 준다', async () => {
  const get = vi.spyOn(api, 'get').mockResolvedValue(schools);
  renderRoutes('/');

  const section = await screen.findByRole('region', { name: '참여 학교 2곳' });
  const [first, second] = within(section).getAllByRole('listitem');
  expect(first).toHaveAttribute('title', '샘플대학교 한울');
  expect(within(first!).getByRole('img', { name: '샘플대학교 한울' })).toHaveAttribute(
    'src',
    `${env.apiBaseUrl}${schools[0]!.symbolUrl}`,
  );
  // 심볼이 없는 학교의 와펜도 이름으로 읽히고, 마우스를 올리면 이름이 보인다.
  expect(second).toHaveAttribute('title', '샘플대학교 새빛');
  expect(within(second!).getByRole('img', { name: '샘플대학교 새빛' })).toHaveTextContent('새');
  expect(within(section).queryByText('샘플대학교 한울')).not.toBeInTheDocument();
  expect(get).toHaveBeenCalledWith('/api/universities', expect.objectContaining({ auth: false }));
});
```

빈 목록 테스트에 `expect(screen.getByRole('region', { name: '참여 학교' })).toBeInTheDocument();`를 더한다("0곳"이라고 쓰지 않는다). 다시 시도 테스트의 마지막 `findByText('샘플대학교 한울')`은 `findByRole('region', { name: '참여 학교 2곳' })`으로 바꾼다.

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/features/landing`
Expected: FAIL ("참여 학교 2곳" 구역이 없음)

- [ ] **Step 3: 구현**

- `SchoolsSection.tsx`: 제목은 학교가 1곳 이상이면 `참여 학교 ${data.length}곳`, 그 밖(불러오는 중·오류·빈 목록)에는 `참여 학교`. `li.landing-school`에 `title={school.name}`, 안에는 `<SchoolBadge school={school} labelled />`만 둔다.
- `landing.css`: `.landing-school__name` 삭제, 아래로 바꾼다(`.landing-schools`의 나머지 선언은 그대로).

```css
/* 참여 학교: 흰 판에 심볼을 촘촘히 놓는다 */
.landing-schools {
  grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
  gap: var(--space-2);
}

.landing-school {
  display: flex;
  justify-content: center;
  min-width: 0;
}

.landing-school .ub-school-badge {
  width: 2.75rem;
  height: 2.75rem;
  font-size: var(--text-md);
}
```

- 문구: `RulesSection.tsx`의 "우리 학교 마스코트 말 4마리가" → "우리 학교 심볼 말 4마리가", `FeaturesSection.tsx`의 "말은 우리 학교 마스코트예요." → "말은 우리 학교 심볼이에요."

- [ ] **Step 4: 통과 확인**

Run: `npm run check`
Expected: 모두 통과

- [ ] **Step 5: 커밋**

```bash
if npm run check; then git add src && git commit -m "첫 화면 참여 학교를 개수와 심볼 격자로 바꾸기 (#59)"; fi
```

### Task 3: README와 실제 화면 확인

**Files:**
- Modify: `README.md` (디자인 절의 "와펜" 항목, "학교·학적 상태 선택" 절의 마스코트 문장, 랜딩 설명)

- [ ] **Step 1: README 고치기**

"마스코트 그림이 있으면…"과 "마스코트 이미지가 없으면…"을 심볼 기준으로 고친다. 적을 것: `symbolUrl`은 API 서버 기준 경로라 `env.apiBaseUrl`을 붙인다, 원으로 자르지 않는다, 심볼 파일은 이 레포에 두지 않는다(넣는 방법은 백엔드 README "학교 데이터와 심볼").

- [ ] **Step 2: 심볼이 든 백엔드 띄우기**

백엔드 README "학교 데이터와 심볼"대로 한다. 심볼 폴더는 레포 밖 임시 폴더(비어 있어야 한다), DB는 compose MySQL(3307)의 **임시 DB**, 백엔드는 `--ubnori.symbols.import-dir=<폴더>`로 시작한다. 프런트는 `.claude/launch.json`의 `ubnori-frontend`(5173)로 띄운다.
Expected: 가져오기 올림 139, 없는 이름·거절 0

- [ ] **Step 3: 브라우저로 확인**

- 첫 화면(넓은 화면, 360px): 제목 "참여 학교 142곳"(샘플 3 포함), 격자의 `img` 139개가 스크롤 뒤 모두 `naturalWidth > 0`, 와펜 3개, `document.documentElement.scrollWidth <= window.innerWidth`.
- 네모·가로로 긴 심볼(경상국립대, 조선대, 부산외대 등)이 잘리지 않고, 흰색이 많은 심볼이 흰 바탕에서 사라지지 않는지 눈으로 본다.
- 학교 선택(로컬 테스트 계정): 목록이 안에서 스크롤되고, 검색·고르기·학교 색이 동작하며, 심볼이 보인다.
- 콘솔 오류 없음.
Expected: 모두 그대로. 다르면 고치고 테스트를 더한 뒤 다시 본다. 스크린샷은 사용자에게 보여 주고 커밋하지 않는다.

- [ ] **Step 4: 정리**

만든 테스트 계정·임시 DB·Redis 키를 지우고 서버를 끈다.
Expected: 5173·8080에 남은 프로세스 없음

- [ ] **Step 5: 커밋**

```bash
if npm run check; then git add README.md && git commit -m "학교 심볼 표시를 README에 적기 (#59)"; fi
```
