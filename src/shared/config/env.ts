export interface Env {
  /** 백엔드 API 주소. 끝 슬래시가 없다. */
  apiBaseUrl: string;
  /** 학교 교표를 보일지. 상표권 확인 전까지 기본은 꺼짐이고, 임시 아이콘(학교 색 + 첫 글자)을 쓴다. */
  showSchoolSymbols: boolean;
}

interface RawEnv {
  VITE_API_BASE_URL?: string;
  VITE_SHOW_SCHOOL_SYMBOLS?: string;
  DEV: boolean;
}

const DEV_API_BASE_URL = 'http://localhost:8080';

/**
 * 환경변수를 검사해 쓸 수 있는 값으로 바꾼다. 잘못된 설정은 화면이 이상하게 동작한 뒤가 아니라 앱이 시작할 때 이유와 함께 바로 알려 준다.
 * 개발에서는 API 주소를 비워 둘 수 있고, 운영 빌드에서는 비워 둘 수 없다(엉뚱한 주소로 요청이 나가는 사고를 막기 위해).
 */
export function parseEnv(raw: RawEnv): Env {
  const configured = raw.VITE_API_BASE_URL?.trim();
  const value = configured || (raw.DEV ? DEV_API_BASE_URL : '');
  if (!value) {
    throw new Error(
      'VITE_API_BASE_URL이 설정되지 않았습니다. 운영 빌드에서는 백엔드 API 주소를 반드시 지정해야 합니다.',
    );
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VITE_API_BASE_URL이 올바른 주소가 아닙니다: '${value}'`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`VITE_API_BASE_URL은 http 또는 https 주소여야 합니다: '${value}'`);
  }

  return {
    apiBaseUrl: value.replace(/\/+$/, ''),
    showSchoolSymbols: raw.VITE_SHOW_SCHOOL_SYMBOLS === 'true',
  };
}

export const env: Env = parseEnv(import.meta.env);
