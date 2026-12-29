import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { api } from '@/shared/api';
import { AuthContext, type AuthState } from './authContext';
import { roleFromAccessToken } from './role';

/** 앱을 열 때 한 번 로그인 상태를 복원(쿠키의 Refresh 토큰으로 재발급)하고, 이후 로그인 상태 변화를 화면에 전한다. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const auth = useSyncExternalStore(api.session.subscribe, api.session.getAuth);
  const [restored, setRestored] = useState<{ error: unknown } | null>(null);

  useEffect(() => {
    let cancelled = false;
    // 개발 모드(StrictMode)에서 효과가 두 번 돌아도 재발급은 하나만 나간다(진행 중인 요청을 공유).
    api.restoreSession().then(
      () => !cancelled && setRestored({ error: null }),
      (error: unknown) => !cancelled && setRestored({ error }),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // 로그인에 성공했으면 서버에 닿은 것이다. 남겨 두면 로그아웃한 뒤 "서버에 못 닿아요"가 다시 뜬다.
  if (auth && restored?.error) {
    setRestored({ error: null });
  }

  const value = useMemo<AuthState>(
    () => ({
      status: restored ? 'ready' : 'loading',
      auth,
      role: roleFromAccessToken(auth?.accessToken),
      restoreError: restored?.error ?? null,
    }),
    [auth, restored],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
