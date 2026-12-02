import { useQuery } from '@tanstack/react-query';
import { api } from '@/shared/api';
import type { University } from '@/features/university/api';

/**
 * 신청한 학교(심사 중·반려 화면). 심사 현황 응답에는 학교 번호와 이름만 있고 색·약칭이 없어, 공개 학교 검색을 이름으로
 * 불러 번호가 같은 학교를 찾는다(서버는 바꾸지 않는다). 못 찾거나 불러오지 못하면 undefined이고, 화면은 남색 머리로
 * 정상 동작한다. 검색 결과는 학교 선택 화면의 검색과 같은 쿼리 키라 캐시를 같이 쓴다.
 */
export function useSubmittedSchool(
  request: { universityId: number; universityName: string } | null | undefined,
): University | undefined {
  const name = request?.universityName.trim() ?? '';
  const universityId = request?.universityId;
  const { data } = useQuery({
    queryKey: ['universities', 'search', name],
    queryFn: ({ signal }) =>
      api.get<University[]>('/api/universities', {
        auth: false,
        signal,
        query: { query: name },
      }),
    enabled: name !== '',
    staleTime: 5 * 60_000,
    select: (schools) => schools.find((school) => school.id === universityId),
  });
  return data;
}
