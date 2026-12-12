import { api } from '@/shared/api';

export type ReportReason =
  'OFFENSIVE_NICKNAME' | 'BAD_MANNERS' | 'CHEATING' | 'IMPERSONATION' | 'OTHER';

export const reportReasons: { value: ReportReason; label: string }[] = [
  { value: 'OFFENSIVE_NICKNAME', label: '불쾌한 닉네임' },
  { value: 'BAD_MANNERS', label: '비매너' },
  { value: 'CHEATING', label: '부정행위' },
  { value: 'IMPERSONATION', label: '타교생·도용 의심' },
  { value: 'OTHER', label: '기타' },
];

/** 서버가 새 사유를 보내도 화면이 깨지지 않게 문자열을 받는다. */
export const reportReasonLabel = (reason: string) =>
  reportReasons.find((o) => o.value === reason)?.label ?? '알 수 없음';

export const REPORT_MEMO_MAX = 500;

/** 끝난 판의 상대를 신고한다. 상대가 누구인지는 서버가 판 기록에서 찾는다. */
export function createReport(body: { gameId: string; reason: ReportReason; memo?: string }) {
  return api.post('/api/reports', body);
}
