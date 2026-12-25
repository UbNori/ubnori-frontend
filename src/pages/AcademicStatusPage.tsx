import type { ReactNode } from 'react';
import { paths } from '@/app/paths';
import { useConsents } from '@/features/consent/api';
import { ConsentStep } from '@/features/consent/ConsentStep';
import { AcademicStatusForm } from '@/features/mypage/AcademicStatusForm';
import { useVerificationStatus } from '@/features/onboarding/statusApi';
import { errorMessage } from '@/shared/api';
import { Button, ButtonLink, JacketHeader, LoadingScreen } from '@/shared/ui';

/**
 * 학적 상태 변경 신청. 바꿀 수 없는 경우(심사 중, 확정된 학교 없음)에는 폼 대신 안내를 보이고,
 * 약관에 다시 동의해야 하면 동의 화면을 먼저 보인다.
 */
export function AcademicStatusPage() {
  const verification = useVerificationStatus();
  const consents = useConsents();

  if (verification.data === undefined || consents.data === undefined) {
    const error = verification.error ?? consents.error;
    if (!error) {
      return (
        <Frame>
          <LoadingScreen />
        </Frame>
      );
    }
    return (
      <Frame>
        <p role="alert" className="ub-form-error">
          {errorMessage(error)}
        </p>
        <Button
          onClick={() => {
            void verification.refetch();
            void consents.refetch();
          }}
        >
          다시 시도
        </Button>
      </Frame>
    );
  }

  const { current, request } = verification.data;
  if (request?.status === 'SUBMITTED') {
    return (
      <Frame>
        <p>학적 상태 변경을 심사하고 있어요.</p>
        <p>보통 24시간 안에 결과를 이메일로 알려 드려요.</p>
        <ButtonLink to={paths.me}>마이페이지로</ButtonLink>
      </Frame>
    );
  }
  if (!current) {
    return (
      <Frame>
        <p>지금은 학적 상태를 바꿀 수 없어요.</p>
        <ButtonLink to={paths.me}>마이페이지로</ButtonLink>
      </Frame>
    );
  }
  if (!consents.data.allAgreed) {
    return <ConsentStep items={consents.data.items} />;
  }
  return (
    <Frame>
      <AcademicStatusForm current={current} />
    </Frame>
  );
}

/** 이 화면의 머리와 본문 틀. */
function Frame({ children }: { children: ReactNode }) {
  return (
    <>
      <JacketHeader title="학적 상태 바꾸기" back={{ to: paths.me, label: '마이페이지' }} />
      <main className="ub-page ub-page--narrow ub-stack">
        <title>학적 상태 바꾸기 · 윱놀이</title>
        {children}
      </main>
    </>
  );
}
