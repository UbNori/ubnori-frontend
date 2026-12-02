import type { ReactNode } from 'react';
import { JacketHeader } from '@/shared/ui';

/** 학적 인증의 4단계. 심사 중이 마지막 단계다. */
const STEP_LABELS = ['약관', '학교', '증명서', '심사'] as const;

interface OnboardingHeaderProps {
  title: string;
  /** 지금 단계(0부터). 없으면 단계 표시를 그리지 않는다(반려·오류). */
  step?: 0 | 1 | 2 | 3;
  /** 학교 색 머리. 없거나 #RRGGBB가 아니면 남색이다. */
  schoolColor?: string;
  /** 제목 아래의 한 줄 안내. */
  children?: ReactNode;
}

/** 학적 인증 화면의 과잠 머리: 제목, 4단계 표시, 고른(또는 신청한) 학교의 색. */
export function OnboardingHeader({ title, step, schoolColor, children }: OnboardingHeaderProps) {
  return (
    <JacketHeader
      title={title}
      schoolColor={schoolColor}
      steps={step === undefined ? undefined : { labels: STEP_LABELS, current: step }}
    >
      {children}
    </JacketHeader>
  );
}
