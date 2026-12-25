import type { VerificationType } from '@/features/onboarding/statusApi';
import type { RejectReason } from '@/features/onboarding/statusApi';
import type { ReviewStatus } from './api';

export const statusLabel: Record<ReviewStatus, string> = {
  SUBMITTED: '심사 대기',
  APPROVED: '승인',
  REJECTED: '반려',
};

/** 신청 종류: 첫 학적 인증인지, 학적 상태 변경인지. */
export const typeLabel: Record<VerificationType, string> = {
  INITIAL: '최초',
  STATUS_CHANGE: '변경',
};

/** 목록 탭의 순서. */
export const statusTabs: ReviewStatus[] = ['SUBMITTED', 'APPROVED', 'REJECTED'];

/** 관리자가 반려할 때 고르는 사유. 회원에게는 `rejectReasonText`의 문장으로 안내된다. */
export const rejectReasonOptions: { value: RejectReason; label: string; hint?: string }[] = [
  { value: 'UNREADABLE', label: '판독 불가' },
  { value: 'SCHOOL_MISMATCH', label: '학교 불일치' },
  { value: 'WRONG_DOCUMENT_TYPE', label: '서류 종류 오류' },
  { value: 'ISSUE_DATE_EXPIRED', label: '발급일 만료' },
  { value: 'SUSPECTED_FORGERY', label: '위·변조 의심' },
  { value: 'OTHER', label: '기타', hint: '설명 필수' },
];

export const rejectReasonLabel = (reason: RejectReason | null) =>
  rejectReasonOptions.find((o) => o.value === reason)?.label ?? '';

export const MEMO_MAX = 500;
