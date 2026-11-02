import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { createAppRouter } from '@/app/router';
// 환경변수가 잘못되었으면 화면을 그리기 전에 여기서 오류가 난다.
import '@/shared/config/env';
import './index.css';

const root = document.getElementById('root');
if (!root) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

createRoot(root).render(
  <StrictMode>
    <RouterProvider router={createAppRouter()} />
  </StrictMode>,
);
