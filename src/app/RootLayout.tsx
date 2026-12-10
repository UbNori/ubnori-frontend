import { Outlet } from 'react-router';
import { ConnectionProvider } from '@/features/game/ConnectionProvider';
import { ToastProvider } from '@/shared/ui';
import { SessionNotices } from './SessionNotices';

/**
 * 모든 화면을 감싸는 틀: 토스트, 세션 알림, 실시간 연결(쓰는 화면이 있을 때만 열린다). 머리는 화면마다 자기 것을 그린다(과잠 머리 `JacketHeader`, 관리자는
 * `AdminLayout`의 `AdminHeader`). 로그인 상태에 따른 머리 메뉴는 해당 이슈에서 더한다.
 */
export function RootLayout() {
  return (
    <ToastProvider>
      <SessionNotices />
      <ConnectionProvider>
        <Outlet />
      </ConnectionProvider>
    </ToastProvider>
  );
}
