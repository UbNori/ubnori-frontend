import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api';

export interface Mascot {
  name: string;
  imageUrl: string | null;
  pieceSpriteUrl: string | null;
}

export interface University {
  id: number;
  name: string;
  shortName: string;
  /** 학교 대표색(#RRGGBB). */
  primaryColor: string;
  /** 아직 등록되지 않았으면 null. */
  mascot: Mascot | null;
}

/** 참여 학교 목록. 로그인 없이 부를 수 있다(랜딩·가입 화면). */
export function useUniversities() {
  return useQuery({
    queryKey: ['universities'],
    queryFn: ({ signal }) => api.get<University[]>('/api/universities', { auth: false, signal }),
    // 학교는 자주 바뀌지 않는다.
    staleTime: 5 * 60_000,
  });
}
