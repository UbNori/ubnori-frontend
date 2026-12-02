import { errorMessage } from '@/shared/api';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { Button, JacketHeader, LoadingScreen } from '@/shared/ui';
import { OnboardingHeader } from './OnboardingHeader';
import { rejectReasonText } from './rejectReason';
import { useVerificationStatus } from './statusApi';
import { useSubmittedSchool } from './useSubmittedSchool';

/** 반려 화면: 사유와 고치는 방법을 보여 주고, 새 증명서로 다시 신청하도록 안내한다. */
export function RejectedScreen({ onReapply }: { onReapply: () => void }) {
  const { data, isPending, isError, error, refetch } = useVerificationStatus();
  // 훅은 일찍 돌아가기 전에 부른다. 신청한 학교의 색을 못 찾으면 남색으로 정상이다.
  const school = useSubmittedSchool(data?.request);

  if (isPending) {
    return (
      <>
        <JacketHeader />
        <LoadingScreen />
      </>
    );
  }
  if (isError) {
    return (
      <>
        <OnboardingHeader title="인증이 반려되었어요" />
        <main className="ub-page ub-page--narrow ub-stack">
          <title>인증이 반려되었어요 · 윱놀이</title>
          <p role="alert" className="ub-form-error">
            {errorMessage(error)}
          </p>
          <Button onClick={() => void refetch()}>다시 시도</Button>
        </main>
      </>
    );
  }

  const request = data.request;
  const reason = request?.rejectReason;
  return (
    <>
      <OnboardingHeader title="인증이 반려되었어요" schoolColor={school?.primaryColor}>
        <p className="onb-header-note">서류를 고쳐 다시 신청할 수 있어요.</p>
      </OnboardingHeader>
      <main className="ub-page ub-page--narrow ub-stack">
        <title>인증이 반려되었어요 · 윱놀이</title>
        <SchoolTheme primaryColor={school?.primaryColor ?? ''}>
          {request && <p>{request.universityName}에 낸 학적 인증을 승인하지 못했어요.</p>}
          <div className="onb-notice onb-notice--danger" role="note">
            <strong>반려 사유</strong>
            <p>{reason ? rejectReasonText[reason] : '자세한 사유를 확인하지 못했어요.'}</p>
            {request?.rejectMemo && <p className="onb-memo">관리자 메모: {request.rejectMemo}</p>}
          </div>
          <p>이전에 올린 파일은 다시 쓸 수 없어요. 새로 준비한 증명서로 다시 신청해 주세요.</p>
          <Button fullWidth onClick={onReapply}>
            다시 신청하기
          </Button>
        </SchoolTheme>
      </main>
    </>
  );
}
