import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { AppRouterProvider } from '@/app/AppRouterProvider';
import { routes } from '@/app/router';
import { AuthContext, type AuthState } from '@/features/auth/authContext';
import type { Role } from '@/features/auth/role';
import { api, createQueryClient, type AccountStatus, type AuthResponse } from '@/shared/api';

export function member(accountStatus: AccountStatus): AuthResponse {
  return {
    userId: 1,
    nickname: '윷꾼',
    accountStatus,
    accessToken: 'tok',
    tokenType: 'Bearer',
    expiresIn: 1800,
  };
}

/** 로그인 상태를 정해 두고 앱의 실제 라우트를 그린다. 로그인 상태를 안 주면 비회원. */
export function renderRoutes(
  path: string,
  who: {
    auth?: AuthResponse | null;
    role?: Role | null;
    status?: AuthState['status'];
    restoreError?: unknown;
  } = {},
) {
  // 랜딩이 학교 목록을 부른다. 테스트가 따로 정해 두지 않았다면 빈 목록으로 막아 실제 네트워크로 나가지 않게 한다.
  if (!vi.isMockFunction(api.get)) {
    vi.spyOn(api, 'get').mockResolvedValue([]);
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const state: AuthState = {
    status: who.status ?? 'ready',
    auth: who.auth ?? null,
    role: who.role ?? null,
    restoreError: who.restoreError ?? null,
  };
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AuthContext value={state}>
        <AppRouterProvider router={router} />
      </AuthContext>
    </QueryClientProvider>,
  );
  return router;
}
