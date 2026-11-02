import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router';
import { createAppRouter } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { createQueryClient } from '@/shared/api';
// 환경변수가 잘못되었으면 화면을 그리기 전에 여기서 오류가 난다.
import '@/shared/config/env';
import './index.css';

const queryClient = createQueryClient();

const root = document.getElementById('root');
if (!root) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={createAppRouter()} />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
