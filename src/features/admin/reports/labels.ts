import type { ReportStatus } from './api';

/** 목록 탭의 순서. */
export const reportStatusTabs: ReportStatus[] = ['OPEN', 'RESOLVED', 'DISMISSED'];

const statuses: Record<string, string> = { OPEN: '대기', RESOLVED: '조치', DISMISSED: '기각' };
const actions: Record<string, string> = { SUSPEND: '정지', RESET_NICKNAME: '닉네임 변경' };

// 서버가 새 값을 보내도 화면이 깨지지 않게 문자열을 받는다.
export const reportStatusLabel = (status: string) => statuses[status] ?? '알 수 없음';
export const reportActionLabel = (action: string) => actions[action] ?? '알 수 없음';
