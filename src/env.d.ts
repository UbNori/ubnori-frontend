/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 백엔드 API 주소. 운영 빌드에서는 필수다. */
  readonly VITE_API_BASE_URL?: string;
  /** 'true'일 때만 학교 교표를 보인다(상표권 확인 전까지 기본 꺼짐). */
  readonly VITE_SHOW_SCHOOL_SYMBOLS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
