import type { EndReason } from '../protocol';

/** 판이 끝난 이유의 화면 문구. 결과 카드와 마이페이지의 지난 판이 함께 쓴다. */
export const END_REASONS: Record<EndReason, string> = {
  COMPLETED: '졸업 완주',
  IDLE_FORFEIT: '시간 초과 기권',
  ABSENT_FORFEIT: '연결 끊김 기권',
};
