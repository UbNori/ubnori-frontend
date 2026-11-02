/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 백엔드 API 주소. 운영 빌드에서는 필수다. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
