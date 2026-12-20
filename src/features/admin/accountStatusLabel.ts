import type { AccountStatus } from '@/shared/api';

/** 관리자 화면이 보이는 회원의 계정 상태 이름. */
export const accountStatusLabel: Record<AccountStatus, string> = {
  PENDING_VERIFICATION: '인증 전',
  UNDER_REVIEW: '심사 중',
  ACTIVE: '활성',
  REJECTED: '반려됨',
  SUSPENDED: '정지',
  WITHDRAWN: '탈퇴',
};
