import { useAuth } from '@/features/auth/authContext';
import { useConsents } from '@/features/consent/api';
import { ConsentStep } from '@/features/consent/ConsentStep';
import { errorMessage } from '@/shared/api';
import { Button, LoadingScreen } from '@/shared/ui';
import { PlaceholderPage } from './PlaceholderPage';

/**
 * 학적 인증 화면. 신청할 수 있는 회원(인증 전·반려)은 필수 약관 동의를 먼저 마쳐야 하고, 심사 중인 회원은
 * 동의를 이미 마쳤으므로 묻지 않는다. 이어지는 단계(학교·증명서·심사 현황)는 다음 이슈에서 이 자리에 붙는다.
 */
export function OnboardingPage() {
  const { auth } = useAuth();
  const canApply =
    auth?.accountStatus === 'PENDING_VERIFICATION' || auth?.accountStatus === 'REJECTED';
  const consents = useConsents(canApply);

  if (canApply && consents.isPending) {
    return <LoadingScreen />;
  }
  if (canApply && consents.isError) {
    return (
      <main className="ub-page ub-page--narrow ub-stack">
        <title>학적 인증 · 윱놀이</title>
        <h1>학적 인증</h1>
        <p role="alert" className="ub-form-error">
          {errorMessage(consents.error)}
        </p>
        <Button onClick={() => void consents.refetch()}>다시 시도</Button>
      </main>
    );
  }
  if (canApply && consents.data && !consents.data.allAgreed) {
    return <ConsentStep items={consents.data.items} />;
  }
  return <PlaceholderPage title="학적 인증" />;
}
