import { errorMessage } from '@/shared/api';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, JacketHeader, LoadingScreen, SchoolPatch } from '@/shared/ui';
import { academicStatusOptions } from './academicStatus';
import { OnboardingHeader } from './OnboardingHeader';
import { useVerificationStatus } from './statusApi';
import { useSubmittedSchool } from './useSubmittedSchool';

/** 심사 중 화면: 무엇을 신청했는지, 언제쯤 결과가 나오는지 알려 주고, 결과가 나오면 스스로 다음 화면으로 넘어간다. */
export function ReviewPendingScreen() {
  const { data, isPending, isError, error, refetch, isRefetching } = useVerificationStatus({
    poll: true,
  });
  // 훅은 일찍 돌아가기 전에 부른다. 신청한 학교의 색을 찾는 동안에도 화면은 남색으로 정상이다.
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
        <OnboardingHeader title="심사 중이에요" />
        <main className="ub-page ub-page--narrow ub-stack">
          <title>심사 중 · 윱놀이</title>
          <p role="alert" className="ub-form-error">
            {errorMessage(error)}
          </p>
          <Button onClick={() => void refetch()}>다시 시도</Button>
        </main>
      </>
    );
  }

  const request = data.request;
  const status = academicStatusOptions.find((o) => o.value === request?.academicStatus);
  // 학교를 못 찾았으면 신청 현황의 학교 이름 첫 글자를 남색 와펜에 쓴다.
  const patchName = school?.shortName ?? request?.universityName ?? '';
  return (
    <>
      <OnboardingHeader title="심사 중이에요" step={3} schoolColor={school?.primaryColor} />
      <main className="ub-page ub-page--narrow ub-stack">
        <title>심사 중 · 윱놀이</title>
        <SchoolTheme primaryColor={school?.primaryColor ?? ''}>
          {request && (
            <div className="onb-pending-art">
              <SchoolPatch
                variant="pending"
                letter={patchName}
                color={school?.primaryColor ?? ''}
                label={`아직 박음질하기 전인 ${patchName} 와펜`}
              />
            </div>
          )}
          <p className="onb-pending-text">
            증명서를 확인하고 있어요. 보통 <strong>24시간 안에</strong> 결과를 이메일로 알려 드려요.
            승인되면 와펜이 완성돼요.
          </p>
          {request && (
            <dl className="onb-summary">
              <div>
                <dt>학교</dt>
                <dd>{request.universityName}</dd>
              </div>
              <div>
                <dt>학적 상태</dt>
                <dd>{status?.label}</dd>
              </div>
              <div>
                <dt>신청한 때</dt>
                <dd>{formatDateTime(request.submittedAt)}</dd>
              </div>
            </dl>
          )}
          <p className="onb-pending-note">결과가 나오면 이 화면이 자동으로 바뀌어요.</p>
          <p className="onb-pending-note">
            기다리는 동안{' '}
            <a href="/#landing-rules" target="_blank" rel="noopener">
              윷놀이 규칙
            </a>
            을 미리 살펴보세요.
          </p>
          <Button variant="secondary" onClick={() => void refetch()} loading={isRefetching}>
            결과 확인하기
          </Button>
        </SchoolTheme>
      </main>
    </>
  );
}
