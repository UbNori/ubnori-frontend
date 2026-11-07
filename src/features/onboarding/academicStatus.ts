import type { University } from '@/features/university/api';

/** 학적 상태. 백엔드 AcademicStatus와 같다. */
export type AcademicStatus = 'ENROLLED' | 'ON_LEAVE' | 'GRADUATED';

export interface AcademicStatusOption {
  value: AcademicStatus;
  label: string;
  /** 이 상태에서 올려야 하는 서류 안내. */
  document: string;
}

export const academicStatusOptions: AcademicStatusOption[] = [
  { value: 'ENROLLED', label: '재학', document: '재학증명서' },
  { value: 'ON_LEAVE', label: '휴학', document: '휴학증명서' },
  { value: 'GRADUATED', label: '졸업', document: '졸업증명서 (학위증명서도 함께 올릴 수 있어요)' },
];

/** 이 단계에서 고른 학교와 학적 상태. 다음 단계(증명서 업로드)가 이 값으로 신청한다. */
export interface SchoolSelection {
  school: University;
  academicStatus: AcademicStatus;
}
