import { useState } from 'react';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { Button } from '@/shared/ui';
import { academicStatusOptions, type SchoolSelection } from './academicStatus';
import { SchoolStep } from './SchoolStep';

/**
 * 약관 동의를 마친 회원의 학적 인증 단계들. 지금은 학교·학적 상태 선택 다음에 증명서 올리기가 이어질 자리다.
 * 고른 값은 화면 안에만 두고(새로고침하면 처음부터), 신청할 때 한꺼번에 서버로 보낸다.
 */
export function OnboardingFlow() {
  const [selection, setSelection] = useState<SchoolSelection | null>(null);
  const [step, setStep] = useState<'school' | 'upload'>('school');

  if (step === 'upload' && selection) {
    const status = academicStatusOptions.find((o) => o.value === selection.academicStatus);
    return (
      <PlaceholderPage title="증명서 올리기">
        <p>
          {selection.school.name} · {status?.label} — {status?.document}
        </p>
        <Button variant="secondary" onClick={() => setStep('school')}>
          이전
        </Button>
      </PlaceholderPage>
    );
  }
  return (
    <SchoolStep
      initial={selection ?? undefined}
      onNext={(next) => {
        setSelection(next);
        setStep('upload');
      }}
    />
  );
}
