import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppRouterProvider } from '@/app/AppRouterProvider';
import { createAppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { clearCacheOnUserChange } from '@/features/auth/clearCacheOnUserChange';
import { api, createQueryClient } from '@/shared/api';
// 환경변수가 잘못되었으면 화면을 그리기 전에 여기서 오류가 난다.
import '@/shared/config/env';
import './index.css';

const queryClient = createQueryClient();
// AuthProvider보다 먼저 지켜봐야, 회원이 바뀐 화면이 그려지기 전에 앞 사람의 캐시가 비워진다.
clearCacheOnUserChange(api.session, queryClient);

const root = document.getElementById('root');
if (!root) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppRouterProvider router={createAppRouter()} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
