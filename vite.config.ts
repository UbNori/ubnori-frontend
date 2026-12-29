import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { ogMeta } from './plugins/ogMeta.ts';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), ogMeta()],
  resolve: {
    // import ... from '@/shared/...' 처럼 src 기준 절대경로로 가져온다. tsconfig.app.json의 paths와 같이 바꾼다.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    // 작은 파일은 CSS에 박아 넣는 것이 Vite 기본이지만, 글꼴 조각은 예외로 둔다. 박아 넣으면 브라우저가 쓰지 않는
    // 조각(옛 woff 사본)까지 스타일 파일에 실려 첫 화면이 느려진다. undefined면 Vite 기본 판단을 따른다.
    assetsInlineLimit: (filePath: string) => (/\.woff2?$/.test(filePath) ? false : undefined),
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
