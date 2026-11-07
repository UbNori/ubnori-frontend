import { useState } from 'react';
import type { SchoolSelection } from './academicStatus';
import { SchoolStep } from './SchoolStep';
import { UploadStep } from './UploadStep';

/**
 * 약관 동의를 마친 회원의 학적 인증 단계: 학교·학적 상태 선택 → 증명서 올리기와 신청.
 * 고른 값은 화면 안에만 두고(새로고침하면 처음부터), 신청할 때 한꺼번에 서버로 보낸다. 신청에 성공하면 계정이
 * 심사 중이 되어 이 흐름 대신 심사 현황이 보인다.
 */
export function OnboardingFlow() {
  const [selection, setSelection] = useState<SchoolSelection | null>(null);
  const [step, setStep] = useState<'school' | 'upload'>('school');

  if (step === 'upload' && selection) {
    return <UploadStep selection={selection} onBack={() => setStep('school')} />;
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
