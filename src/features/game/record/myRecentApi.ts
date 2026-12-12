import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/authContext';
import { api } from '@/shared/api';
import { shouldRetry } from '@/shared/api/queryClient';

export type RecentResult = 'WIN' | 'LOSE';

/** 로비 요약에 쓰는 최근 판 수. */
export const RECENT_SIZE = 10;

/** 내 전적 첫 쪽에서 승패만 최근 판부터 순서대로 읽는다. 모양이 이상하면 `INVALID_RECENT`. */
export async function getMyRecent(signal?: AbortSignal): Promise<RecentResult[]> {
  const body = await api.get<unknown>('/api/games/me', {
    signal,
    query: { page: 0, size: RECENT_SIZE },
  });
  const items =
    typeof body === 'object' && body !== null ? (body as { items?: unknown }).items : undefined;
  if (!Array.isArray(items)) {
    throw new Error('INVALID_RECENT');
  }
  const results: RecentResult[] = [];
  for (const item of items) {
    const result =
      typeof item === 'object' && item !== null ? (item as { result?: unknown }).result : undefined;
    if (result === 'WIN' || result === 'LOSE') {
      results.push(result);
    }
  }
  return results;
}

export function summarizeRecent(results: RecentResult[]): {
  games: number;
  wins: number;
  losses: number;
} {
  const wins = results.filter((result) => result === 'WIN').length;
  return { games: results.length, wins, losses: results.length - wins };
}

/** 로비에 들어올 때마다 다시 부른다(방금 끝난 판이 보이도록). 캐시된 값은 불러오는 동안만 보인다. */
export function useMyRecent() {
  const userId = useAuth().auth?.userId ?? null;
  return useQuery({
    queryKey: ['my-recent', userId],
    queryFn: ({ signal }) => getMyRecent(signal),
    staleTime: 0,
    retry: (failureCount, error) =>
      error instanceof Error && error.message === 'INVALID_RECENT'
        ? false
        : shouldRetry(failureCount, error),
  });
}
