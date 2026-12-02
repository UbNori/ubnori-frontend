import { Navigate, Outlet, useLocation } from 'react-router';
import { decideAccess, type Access } from '@/features/auth/access';
import { useAuth } from '@/features/auth/authContext';
import { AdminHeader } from '@/features/admin/AdminHeader';
import { JacketHeader, LoadingScreen } from '@/shared/ui';
import { useOwnHeader } from './routeHandle';

/**
 * 계정 상태에 따라 안쪽 화면에 들어가게 하거나 알맞은 화면으로 보낸다. 라우트에서 레이아웃 라우트로 쓴다.
 * 로그인 상태는 실시간으로 따라가므로, 상태가 바뀌면(로그인·로그아웃·인증 완료·정지) 화면이 알아서 옮겨 간다.
 */
export function RouteGuard({ access }: { access: Access }) {
  const { status, auth, role } = useAuth();
  const location = useLocation();
  const ownHeader = useOwnHeader();

  // 로그인 상태를 복원하는 동안은 비회원이 아니다. 판단을 미루고 기다린다(로그인 화면으로 잘못 튕기지 않게).
  if (status === 'loading') {
    return (
      <>
        {/* 자기 머리를 그리는 화면은 공통 머리가 꺼져 있어, 기다리는 동안의 머리를 여기서 그린다. */}
        {ownHeader && (access === 'admin' ? <AdminHeader /> : <JacketHeader />)}
        <LoadingScreen label="로그인 상태를 확인하는 중" />
      </>
    );
  }

  const from = (location.state as { from?: unknown } | null)?.from;
  const decision = decideAccess(access, auth, role, from);
  if (decision.allow) {
    return <Outlet />;
  }
  // 로그인이 필요해서 쫓겨나는 경우에만 원래 가려던 화면을 기억해 둔다.
  const wantsLogin = decision.redirectTo === '/login';
  return (
    <Navigate
      to={decision.redirectTo}
      replace
      state={wantsLogin ? { from: location.pathname + location.search } : undefined}
    />
  );
}
