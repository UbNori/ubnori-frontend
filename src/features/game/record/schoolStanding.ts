import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/authContext';
import { getSchoolRanking, retryRanking, type SchoolEntry } from '@/features/ranking/rankingApi';
import { myDelta, mySchoolCounted, type RecordState } from './recordApi';

export interface SchoolStanding {
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
  /** 내 학교의 이번 시즌 줄. 서버가 `me`를 안 주면 null. */
  standing: SchoolEntry | null;
  /** 시즌 순위에 필요한 판 수. 모르면 null. */
  minGames: number | null;
}

/**
 * 결과 화면용: 이 판이 내 학교 기록에 들어갔을 때만 이번 시즌 학교 순위를 불러 내 학교 줄을 돌려준다.
 * 랭킹 화면의 캐시와 섞지 않는다(키에 회원·판 번호): 거기서 30초 안에 본 옛 순위에는 방금 판이 빠져 있다.
 */
export function useSchoolStanding(gameId: string, record: RecordState): SchoolStanding {
  const userId = useAuth().auth?.userId ?? null;
  const counted =
    record.status === 'ready' &&
    record.record !== null &&
    typeof myDelta(record.record) === 'number' &&
    mySchoolCounted(record.record) === true;
  const query = useQuery({
    queryKey: ['game-school-standing', userId, gameId],
    queryFn: ({ signal }) => getSchoolRanking('season', signal),
    enabled: counted,
    staleTime: Infinity,
    retry: retryRanking,
  });
  if (!counted) {
    return { status: 'idle', standing: null, minGames: null };
  }
  if (query.data) {
    return { status: 'ready', standing: query.data.me, minGames: query.data.minGames };
  }
  return { status: query.isError ? 'unavailable' : 'loading', standing: null, minGames: null };
}
