import { createContext, useContext } from 'react';
import type { AuthResponse } from '@/shared/api';
import type { Role } from './role';

export interface AuthState {
  /** 앱을 연 직후 로그인 상태를 복원하는 동안은 loading. 이때 auth가 null이어도 "비회원"이 아니다. */
  status: 'loading' | 'ready';
  /** 로그인한 회원. 비회원이면 null. */
  auth: AuthResponse | null;
  /** 역할(토큰에서 읽음, 화면 분기용). 비회원이거나 읽을 수 없으면 null. */
  role: Role | null;
  /** 복원 중 서버·네트워크 오류가 났으면 그 오류(로그인 안 됨과 구분하기 위해). */
  restoreError: unknown;
}

export const AuthContext = createContext<AuthState | null>(null);

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) {
    throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있습니다.');
  }
  return state;
}
