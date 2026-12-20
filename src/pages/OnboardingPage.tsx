import { useState } from 'react';
import { useAuth } from '@/features/auth/authContext';
import { WithdrawButton } from '@/features/auth/WithdrawButton';
import { useConsents } from '@/features/consent/api';
import { ConsentStep } from '@/features/consent/ConsentStep';
import { OnboardingFlow } from '@/features/onboarding/OnboardingFlow';
import { OnboardingHeader } from '@/features/onboarding/OnboardingHeader';
import { RejectedScreen } from '@/features/onboarding/RejectedScreen';
import { ReviewPendingScreen } from '@/features/onboarding/ReviewPendingScreen';
import { errorMessage } from '@/shared/api';
import { Button, JacketHeader, LoadingScreen } from '@/shared/ui';

/**
 * 학적 인증 화면. 계정 상태에 따라 단계가 달라진다.
 * - 인증 전: 약관 동의 → 학교·학적 상태 → 증명서 올리기·신청
 * - 심사 중: 심사 현황(결과가 나오면 스스로 넘어간다. 승인되면 라우트 가드가 로비로 보낸다)
 * - 반려: 사유 안내 → 다시 신청(위 신청 단계를 처음부터)
 *
 * 어느 단계에서든 아래에서 탈퇴할 수 있다.
 */
export function OnboardingPage() {
  const { auth } = useAuth();
  const [reapplying, setReapplying] = useState(false);

  let screen = <ApplyGate />;
  if (auth?.accountStatus === 'UNDER_REVIEW') {
    screen = <ReviewPendingScreen />;
  } else if (auth?.accountStatus === 'REJECTED' && !reapplying) {
    screen = <RejectedScreen onReapply={() => setReapplying(true)} />;
  }

  return (
    <>
      {screen}
      {/* 단계가 바뀌어도 열어 둔 창이 남도록 화면 밖에 한 번만 둔다. */}
      <div className="ub-page ub-page--narrow onb-withdraw">
        <WithdrawButton />
      </div>
    </>
  );
}

/** 신청 단계. 필수 약관에 모두 동의해야 증명서를 받는 단계로 들어간다. */
function ApplyGate() {
  const consents = useConsents();

  if (consents.isPending) {
    return (
      <>
        <JacketHeader />
        <LoadingScreen />
      </>
    );
  }
  if (consents.isError) {
    return (
      <>
        <OnboardingHeader title="학적 인증" />
        <main className="ub-page ub-page--narrow ub-stack">
          <title>학적 인증 · 윱놀이</title>
          <p role="alert" className="ub-form-error">
            {errorMessage(consents.error)}
          </p>
          <Button onClick={() => void consents.refetch()}>다시 시도</Button>
        </main>
      </>
    );
  }
  if (!consents.data.allAgreed) {
    return <ConsentStep items={consents.data.items} />;
  }
  return <OnboardingFlow />;
}
