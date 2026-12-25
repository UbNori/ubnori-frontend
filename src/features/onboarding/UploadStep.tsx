import { useState } from 'react';
import { ApiError, errorMessage } from '@/shared/api';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { Button } from '@/shared/ui';
import { useQueryClient } from '@tanstack/react-query';
import { consentKey } from '@/features/consent/api';
import { academicStatusOptions, type SchoolSelection } from './academicStatus';
import { OnboardingHeader } from './OnboardingHeader';
import { DocumentPicker, PrivacyNotice } from './DocumentPicker';
import { uploadState, useDocumentUploads } from './useDocumentUploads';
import { useApplyVerification } from './verificationApi';

interface UploadStepProps {
  selection: SchoolSelection;
  /** 학교·학적 상태를 다시 고르러 돌아간다. */
  onBack: () => void;
}

/** 학적 인증 세 번째 단계: 증명서를 올리고 신청한다. 성공하면 계정이 심사 중이 되어 이 화면은 심사 현황으로 바뀐다. */
export function UploadStep({ selection, onBack }: UploadStepProps) {
  const uploads = useDocumentUploads();
  const { items } = uploads;
  const apply = useApplyVerification();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const status = academicStatusOptions.find((o) => o.value === selection.academicStatus);
  const { ready, hint } = uploadState(items);

  function submit() {
    setSubmitError(null);
    apply.mutate(
      {
        universityId: selection.school.id,
        academicStatus: selection.academicStatus,
        documentKeys: items.flatMap((i) => (i.key ? [i.key] : [])),
      },
      {
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'CONSENT_REQUIRED') {
            // 약관 버전이 올라가 다시 동의가 필요하다. 동의 현황을 새로 받으면 동의 화면으로 넘어간다.
            void queryClient.invalidateQueries({ queryKey: consentKey });
            return;
          }
          if (error instanceof ApiError && error.code === 'INVALID_UNIVERSITY') {
            setSubmitError(`${error.message} 학교를 다시 골라 주세요.`);
            return;
          }
          setSubmitError(errorMessage(error));
        },
      },
    );
  }

  return (
    <>
      <OnboardingHeader
        title="증명서를 올려 주세요"
        step={2}
        schoolColor={selection.school.primaryColor}
      />
      <main className="ub-page ub-page--narrow">
        <title>증명서 올리기 · 윱놀이</title>
        <SchoolTheme primaryColor={selection.school.primaryColor}>
          <p>
            <strong>{selection.school.name}</strong> · {status?.label} —{' '}
            <strong>{status?.document}</strong>를 올려 주세요.
          </p>

          <PrivacyNotice />

          <div className="ub-stack">
            <DocumentPicker
              uploads={uploads}
              busy={apply.isPending}
              onPick={() => setSubmitError(null)}
            />

            {submitError && (
              <p role="alert" className="ub-form-error">
                {submitError}
              </p>
            )}

            <Button fullWidth onClick={submit} disabled={!ready} loading={apply.isPending}>
              인증 신청하기
            </Button>
            {!ready && !apply.isPending && (
              <p className="onb-hint" aria-live="polite">
                {hint}
              </p>
            )}
            <Button variant="secondary" fullWidth onClick={onBack} disabled={apply.isPending}>
              이전
            </Button>
          </div>
        </SchoolTheme>
      </main>
    </>
  );
}
