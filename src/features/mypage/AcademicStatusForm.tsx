import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { consentKey } from '@/features/consent/api';
import { academicStatusOptions, type AcademicStatus } from '@/features/onboarding/academicStatus';
import { DocumentPicker, PrivacyNotice } from '@/features/onboarding/DocumentPicker';
import { type CurrentSchool, verificationKey } from '@/features/onboarding/statusApi';
import { uploadState, useDocumentUploads } from '@/features/onboarding/useDocumentUploads';
import { useSubmittedSchool } from '@/features/onboarding/useSubmittedSchool';
import { useApplyVerification } from '@/features/onboarding/verificationApi';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, useToast } from '@/shared/ui';
import './mypage.css';

/** 다른 창에서 이미 신청했거나 승인돼 화면의 현황이 낡은 경우의 오류. */
const STALE_CODES = [
  'VERIFICATION_IN_REVIEW',
  'SAME_ACADEMIC_STATUS',
  'UNIVERSITY_CHANGE_NOT_ALLOWED',
];

/** 학적 상태 변경 신청: 학교는 그대로 두고, 바꿀 상태를 골라 증명서를 올린다. */
export function AcademicStatusForm({ current }: { current: CurrentSchool }) {
  const uploads = useDocumentUploads();
  const apply = useApplyVerification();
  const school = useSubmittedSchool(current);
  const queryClient = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState<AcademicStatus | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const now = academicStatusOptions.find((o) => o.value === current.academicStatus);
  const options = academicStatusOptions.filter((o) => o.value !== current.academicStatus);
  // 그사이 지금 상태가 바뀌었으면 골라 둔 값이 선택지에서 빠진다.
  const wanted = options.find((o) => o.value === chosen);
  const { ready, hint } = uploadState(uploads.items);

  function submit() {
    if (!wanted) return;
    setSubmitError(null);
    apply.mutate(
      {
        universityId: current.universityId,
        academicStatus: wanted.value,
        documentKeys: uploads.items.flatMap((i) => (i.key ? [i.key] : [])),
      },
      {
        onSuccess: (status) => {
          // 응답이 새 현황 전체다. 바로 넣어, 다시 받기가 늦거나 실패해도 마이페이지가 심사 중으로 보이게 한다.
          queryClient.setQueryData(verificationKey, status);
          toast.show('변경 신청을 보냈어요.', 'success');
          void navigate(paths.me);
        },
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'CONSENT_REQUIRED') {
            // 약관 버전이 올라갔다. 동의 현황을 새로 받으면 동의 화면으로 넘어간다.
            void queryClient.invalidateQueries({ queryKey: consentKey });
            return;
          }
          if (error instanceof ApiError && STALE_CODES.includes(error.code)) {
            // 화면이 바뀔 수 있어, 화면에 남지 않는 알림으로 알리고 현황을 새로 받는다.
            toast.show(error.message, 'error');
            void queryClient.invalidateQueries({ queryKey: verificationKey });
            return;
          }
          setSubmitError(errorMessage(error));
        },
      },
    );
  }

  return (
    <SchoolTheme primaryColor={school?.primaryColor ?? ''}>
      <div className="ub-stack">
        <div>
          <p className="ub-me__who">
            {school && <SchoolBadge school={school} />}
            <strong>{current.universityName}</strong>
          </p>
          <p className="ub-me__line ub-me__muted">
            지금 학적 상태: {now?.label} (학교는 바꿀 수 없어요)
          </p>
        </div>

        <fieldset className="onb-fieldset">
          <legend className="onb-legend">바꿀 상태</legend>
          <div className="onb-status">
            {options.map((o) => (
              <label key={o.value} className="onb-status__option">
                <input
                  type="radio"
                  name="academicStatus"
                  value={o.value}
                  checked={wanted?.value === o.value}
                  onChange={() => {
                    setChosen(o.value);
                    setSubmitError(null);
                  }}
                  disabled={apply.isPending}
                />
                {o.label}
              </label>
            ))}
          </div>
        </fieldset>

        {wanted && (
          <p>
            <strong>{wanted.document}</strong>를 올려 주세요.
          </p>
        )}
        <PrivacyNotice />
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

        <Button fullWidth onClick={submit} disabled={!wanted || !ready} loading={apply.isPending}>
          변경 신청하기
        </Button>
        {(!wanted || !ready) && !apply.isPending && (
          <p className="onb-hint" aria-live="polite">
            {wanted ? hint : '바꿀 상태를 골라 주세요.'}
          </p>
        )}
      </div>
    </SchoolTheme>
  );
}
