import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Outlet } from 'react-router';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, LoadingScreen } from '@/shared/ui';
import './adminShell.css';
import { LogoutButton } from './LogoutButton';
import { mfaStateKey, useMfaState } from './mfaApi';
import { MfaSetupScreen } from './MfaSetupScreen';
import { MfaVerifyScreen } from './MfaVerifyScreen';

const isMfaDenied = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === 'MFA_REQUIRED' || error.code === 'MFA_SETUP_REQUIRED');

/**
 * 관리자 화면(`/admin/*`)의 문. 2단계 인증을 마친 관리자에게만 안쪽 화면을 열고, 아니면 등록 화면이나 코드 입력 화면을 보여 준다.
 * 안쪽 화면의 요청이 중간에 `MFA_REQUIRED`로 거절되면(12시간이 지났거나 운영자가 등록을 초기화했을 때) 다시 확인해
 * 코드 입력 화면으로 돌려보낸다.
 */
export function AdminMfaGate() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useMfaState();

  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      // 문 자신의 확인(mfaStateKey)이 아니라 안쪽 화면의 요청이 인증 때문에 거절된 경우만 다시 확인한다.
      if (event.query.queryKey[1] !== mfaStateKey[1] && isMfaDenied(event.query.state.error)) {
        void queryClient.invalidateQueries({ queryKey: mfaStateKey });
      }
    });
    return unsubscribe;
  }, [queryClient]);

  if (isPending) {
    return <LoadingScreen />;
  }
  if (isError) {
    return (
      <main className="ub-page ub-page--narrow ub-stack adm-card">
        <title>관리자 · 윱놀이</title>
        <h1>관리자</h1>
        <p role="alert" className="ub-form-error">
          {errorMessage(error)}
        </p>
        <Button onClick={() => void refetch()}>다시 시도</Button>
        <LogoutButton />
      </main>
    );
  }
  if (data === 'setup') return <MfaSetupScreen />;
  if (data === 'verify') return <MfaVerifyScreen />;
  return <Outlet />;
}
