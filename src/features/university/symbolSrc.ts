import { env } from '@/shared/config/env';

/**
 * 학교 교표 그림의 주소. 교표를 끈 상태(기본)이거나 주소가 없으면 null이고, 화면은 임시 아이콘을 보인다. 서버가 주는 주소는
 * API 서버 기준이라 앞에 붙이지 않으면 프런트 서버로 요청이 간다.
 */
export function symbolSrc(symbolUrl: string | null): string | null {
  return env.showSchoolSymbols && symbolUrl ? `${env.apiBaseUrl}${symbolUrl}` : null;
}
