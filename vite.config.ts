import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    // import ... from '@/shared/...' 처럼 src 기준 절대경로로 가져온다. tsconfig.app.json의 paths와 같이 바꾼다.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    // 백엔드가 이 주소(localhost:5173)만 CORS로 허용한다. 포트가 이미 쓰이면 조용히 5174로 넘어가
    // 로그인이 막히는 일이 없도록, 다른 포트로 뜨지 않고 바로 실패하게 한다.
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
