import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/authContext';
import { api } from '@/shared/api';
import { keepWhenOnlyLastPartChanged, shouldRetry } from '@/shared/api/queryClient';
import type { EndReason, GameMode } from '../protocol';

/** 마이페이지의 한 쪽에 보이는 판 수. */
export const HISTORY_SIZE = 10;

export interface MyGame {
  gameId: string;
  result: 'WIN' | 'LOSE';
  mode: GameMode | null;
  endReason: EndReason | null;
  mmrDelta: number | null;
  opponentNickname: string | null;
  /** 상대 학교의 약칭. 학교가 없으면 null. */
  opponentSchool: string | null;
  endedAt: string | null;
}

export interface MyGamesPage {
  items: MyGame[];
  /** 서버의 쪽 번호(0부터). */
  page: number;
  totalPages: number;
  totalElements: number;
}

const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): T | null =>
  allowed.find((candidate) => candidate === value) ?? null;

function toGame(value: unknown): MyGame | null {
  const raw = record(value);
  const gameId = text(raw.gameId);
  const result = oneOf(raw.result, ['WIN', 'LOSE'] as const);
  if (gameId === null || result === null) {
    return null;
  }
  const opponent = record(raw.opponent);
  return {
    gameId,
    result,
    mode: oneOf(raw.mode, ['QUICK', 'FRIENDLY'] as const),
    endReason: oneOf(raw.endReason, ['COMPLETED', 'IDLE_FORFEIT', 'ABSENT_FORFEIT'] as const),
    mmrDelta: typeof raw.mmrDelta === 'number' ? raw.mmrDelta : null,
    opponentNickname: text(opponent.nickname),
    opponentSchool: text(record(opponent.university).shortName),
    endedAt: text(raw.endedAt),
  };
}

/** 내 전적 한 쪽(최근에 끝난 판부터). `page`는 0부터. 모양이 이상하면 `INVALID_HISTORY`. */
export async function getMyGames(page: number, signal?: AbortSignal): Promise<MyGamesPage> {
  const body = record(
    await api.get<unknown>('/api/games/me', { signal, query: { page, size: HISTORY_SIZE } }),
  );
  const { items, totalPages, totalElements } = body;
  if (
    !Array.isArray(items) ||
    typeof totalPages !== 'number' ||
    typeof totalElements !== 'number'
  ) {
    throw new Error('INVALID_HISTORY');
  }
  return {
    items: items.map(toGame).filter((game) => game !== null),
    page: typeof body.page === 'number' ? body.page : page,
    totalPages,
    totalElements,
  };
}

/** 화면의 `page`(1부터)를 받는다. 들어올 때마다 새로 받고, 쪽을 넘기는 동안은 이전 쪽을 보인다. */
export function useMyGames(page: number) {
  const userId = useAuth().auth?.userId ?? null;
  const queryKey = ['my-games', userId, page] as const;
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => getMyGames(page - 1, signal),
    placeholderData: keepWhenOnlyLastPartChanged(queryKey),
    staleTime: 0,
    retry: (failureCount, error) =>
      error instanceof Error && error.message === 'INVALID_HISTORY'
        ? false
        : shouldRetry(failureCount, error),
  });
}
