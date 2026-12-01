import { Outlet, useMatches } from 'react-router';
import { JacketHeader, ToastProvider } from '@/shared/ui';
import type { RouteHandle } from './routeHandle';
import { SessionNotices } from './SessionNotices';

/**
 * 모든 화면을 감싸는 틀: 공통 머리와 토스트. 자기 머리가 있는 화면(라우트의 ownHeader)에서는 공통 머리를 그리지 않는다. 화면들이
 * 모두 자기 머리를 갖게 되면 공통 머리는 없앤다. 로그인 상태에 따른 머리 메뉴는 해당 이슈에서 더한다.
 */
export function RootLayout() {
  const ownHeader = useMatches().some(
    (match) => (match.handle as RouteHandle | undefined)?.ownHeader,
  );
  return (
    <ToastProvider>
      <SessionNotices />
      {!ownHeader && <JacketHeader />}
      <Outlet />
    </ToastProvider>
  );
}
