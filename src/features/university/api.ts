import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api';

export interface University {
  id: number;
  name: string;
  shortName: string;
  /** 학교 대표색(#RRGGBB). */
  primaryColor: string;
  /** 학교 심볼 그림의 **API 서버 기준** 경로. 심볼이 없으면 null. */
  symbolUrl: string | null;
}

/** 학교를 그리는 데 필요한 것(번호는 필요 없다). 판의 말처럼 번호 없이 학교 정보만 받는 곳에서 쓴다. */
export type SchoolLook = Pick<University, 'name' | 'shortName' | 'primaryColor' | 'symbolUrl'>;

/** 참여 학교 목록. 로그인 없이 부를 수 있다(랜딩·가입 화면). */
export function useUniversities() {
  return useQuery({
    queryKey: ['universities'],
    queryFn: ({ signal }) => api.get<University[]>('/api/universities', { auth: false, signal }),
    // 학교는 자주 바뀌지 않는다.
    staleTime: 5 * 60_000,
  });
}

/**
 * 학교 이름·약칭으로 검색한다(서버가 최대 300개까지 이름순으로 준다). 비어 있으면 전체. 새 검색어의 결과가 오는 동안에는
 * 이전 결과를 그대로 보여 줘 목록이 깜빡이지 않는다. 로그인 없이 부를 수 있다.
 */
export function useUniversitySearch(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['universities', 'search', trimmed],
    queryFn: ({ signal }) =>
      api.get<University[]>('/api/universities', {
        auth: false,
        signal,
        query: { query: trimmed || undefined },
      }),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}
