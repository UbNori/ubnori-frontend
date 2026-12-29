import { Navigate, Outlet, useLocation } from 'react-router';
import { decideAccess, serverProblem, type Access } from '@/features/auth/access';
import { useAuth } from '@/features/auth/authContext';
import { AdminHeader } from '@/features/admin/AdminHeader';
import { ServerUnavailablePage } from '@/pages/ServerUnavailablePage';
import { JacketHeader, LoadingScreen } from '@/shared/ui';

/**
 * 계정 상태에 따라 안쪽 화면에 들어가게 하거나 알맞은 화면으로 보낸다. 라우트에서 레이아웃 라우트로 쓴다.
 * 로그인 상태는 실시간으로 따라가므로, 상태가 바뀌면(로그인·로그아웃·인증 완료·정지) 화면이 알아서 옮겨 간다.
 */
export function RouteGuard({ access }: { access: Access }) {
  const { status, auth, role, restoreError } = useAuth();
  const location = useLocation();

  // 로그인 상태를 복원하는 동안은 비회원이 아니다. 판단을 미루고 기다린다(로그인 화면으로 잘못 튕기지 않게).
  if (status === 'loading') {
    return (
      <>
        {/* 화면은 자기 머리를 그리므로, 로그인 상태를 확인하는 동안의 머리를 여기서 그린다. */}
        {access === 'admin' ? <AdminHeader /> : <JacketHeader />}
        <LoadingScreen label="로그인 상태를 확인하는 중" />
      </>
    );
  }

  // 서버에 못 닿아 로그인 상태를 모르는 것은 비회원이 아니다. 로그인이 필요한 화면은 그렇다고 알린다.
  const problem = access !== 'guest' && !auth ? serverProblem(restoreError) : null;
  if (problem) {
    return (
      <>
        {access === 'admin' && <AdminHeader />}
        <ServerUnavailablePage
          maintenance={problem === 'maintenance'}
          withHeader={access !== 'admin'}
        />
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
