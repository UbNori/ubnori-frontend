import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { AuthContext } from '@/features/auth/authContext';
import { createQueryClient } from '@/shared/api';

/** 랭킹 화면 테스트용: 라우터·쿼리·로그인 상태를 씌워 그린다. */
export function renderRanking(
  ui: ReactElement,
  {
    userId = 1,
    nickname = '윷꾼',
    route = '/ranking',
    client = createQueryClient(),
  }: { userId?: number; nickname?: string; route?: string; client?: QueryClient } = {},
) {
  const view = (element: ReactElement) => (
    <QueryClientProvider client={client}>
      <AuthContext
        value={{
          status: 'ready',
          auth: {
            userId,
            nickname,
            accountStatus: 'ACTIVE',
            accessToken: 't',
            tokenType: 'Bearer',
            expiresIn: 1800,
          },
          role: null,
          restoreError: null,
        }}
      >
        <MemoryRouter initialEntries={[route]}>{element}</MemoryRouter>
      </AuthContext>
    </QueryClientProvider>
  );
  const result = render(view(ui));
  return { ...result, rerender: (next: ReactElement) => result.rerender(view(next)) };
}

export const testSchool = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  name: `학교${id}대학교`,
  shortName: `학교${id}`,
  primaryColor: '#1D4ED8',
  symbolUrl: null,
  ...over,
});

export const testSchoolEntry = (
  id: number,
  rank: number | null,
  over: Record<string, unknown> = {},
) => ({
  rank,
  university: testSchool(id),
  wins: 10,
  losses: 5,
  games: 15,
  winRate: 0.6667,
  ...over,
});
