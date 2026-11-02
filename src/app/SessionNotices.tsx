import { useEffect } from 'react';
import { api } from '@/shared/api';
import { useToast } from '@/shared/ui';

const MESSAGES = {
  expired: '로그인이 만료되었습니다. 다시 로그인해 주세요.',
  suspended: '이용이 정지된 계정입니다.',
} as const;

/** 로그인이 도중에 끝났을 때(만료·정지) 이유를 알린다. 화면 이동은 RouteGuard가 맡는다. */
export function SessionNotices() {
  const toast = useToast();
  useEffect(
    () => api.session.onExpired((reason) => toast.show(MESSAGES[reason], 'error')),
    [toast],
  );
  return null;
}
