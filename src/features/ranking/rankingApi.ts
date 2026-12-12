import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/authContext';
import type { SchoolLook } from '@/features/university/api';
import { api } from '@/shared/api';
import { shouldRetry } from '@/shared/api/queryClient';

export type RankingPeriod = 'season' | 'week';
export type PlayerScope = 'all' | 'school';

/** 개인 랭킹 한 쪽의 크기(서버 기본값과 같다). */
export const PLAYER_PAGE_SIZE = 20;

export type RankedSchool = SchoolLook & { id: number };

export interface SchoolEntry {
  /** 순위 자격에 못 미치면 null. */
  rank: number | null;
  university: RankedSchool;
  wins: number;
  losses: number;
  games: number;
  /** 0~1. */
  winRate: number;
}

export interface SchoolRanking {
  /** 기간의 시작(UTC ISO)·끝(포함하지 않음)·순위에 필요한 판 수. 서버가 안 주면 null. */
  start: string | null;
  end: string | null;
  minGames: number | null;
  entries: SchoolEntry[];
  me: SchoolEntry | null;
}

export interface PlayerEntry {
  rank: number;
  nickname: string;
  university: SchoolLook | null;
  mmr: number;
  games: number;
}

export interface PlayerMe {
  /** 아직 랭킹 대상이 아니면 null. */
  rank: number | null;
  mmr: number;
  games: number;
}

export interface PlayerRanking {
  items: PlayerEntry[];
  /** 서버가 돌려준 쪽(0부터). */
  page: number;
  totalPages: number;
  totalElements: number;
  me: PlayerMe | null;
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

const FALLBACK_COLOR = '#14213D';

/** 학교를 그릴 수 있으면 학교, 아니면 null. */
function toSchool(value: unknown): RankedSchool | null {
  const raw = asObject(value);
  const name = str(raw.name);
  const shortName = str(raw.shortName);
  if (typeof raw.id !== 'number' || name === null || shortName === null) {
    return null;
  }
  return {
    id: raw.id,
    name,
    shortName,
    primaryColor: str(raw.primaryColor) ?? FALLBACK_COLOR,
    symbolUrl: str(raw.symbolUrl),
  };
}

function toSchoolEntry(value: unknown): SchoolEntry | null {
  const raw = asObject(value);
  const university = toSchool(raw.university);
  if (!university) {
    return null;
  }
  return {
    rank: typeof raw.rank === 'number' ? raw.rank : null,
    university,
    wins: num(raw.wins),
    losses: num(raw.losses),
    games: num(raw.games),
    winRate: num(raw.winRate),
  };
}

function toPlayerEntry(value: unknown): PlayerEntry | null {
  const raw = asObject(value);
  const nickname = str(raw.nickname);
  // 순위가 양의 정수가 아니면 "0위" 같은 틀린 줄이 되므로 버린다.
  if (nickname === null || !Number.isInteger(raw.rank) || (raw.rank as number) < 1) {
    return null;
  }
  return {
    rank: raw.rank as number,
    nickname,
    university: toSchool(raw.university),
    mmr: num(raw.mmr),
    games: num(raw.games),
  };
}

function toPlayerMe(value: unknown): PlayerMe | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return null;
  }
  const raw = value as Record<string, unknown>;
  return {
    rank: typeof raw.rank === 'number' ? raw.rank : null,
    mmr: num(raw.mmr),
    games: num(raw.games),
  };
}

/** 학교 랭킹. 기간은 `season`(이번 시즌)·`week`(이번 주). 모양이 이상하면 `INVALID_RANKING`. */
export async function getSchoolRanking(
  period: RankingPeriod,
  signal?: AbortSignal,
): Promise<SchoolRanking> {
  const body = await api.get<unknown>('/api/rankings/universities', {
    signal,
    query: { period },
  });
  const raw = asObject(body);
  if (!Array.isArray(raw.ranking)) {
    throw new Error('INVALID_RANKING');
  }
  const info = asObject(raw.period);
  return {
    start: str(info.start),
    end: str(info.end),
    minGames: typeof info.minGames === 'number' ? info.minGames : null,
    entries: raw.ranking.map(toSchoolEntry).filter((entry) => entry !== null),
    me: toSchoolEntry(raw.me),
  };
}

/** 개인 랭킹 한 쪽. `page`는 0부터. 모양이 이상하면 `INVALID_RANKING`. */
export async function getPlayerRanking(
  scope: PlayerScope,
  page: number,
  signal?: AbortSignal,
): Promise<PlayerRanking> {
  const body = await api.get<unknown>('/api/rankings/users', {
    signal,
    query: { scope, page, size: PLAYER_PAGE_SIZE },
  });
  const raw = asObject(body);
  const list = asObject(raw.ranking);
  if (!Array.isArray(list.items)) {
    throw new Error('INVALID_RANKING');
  }
  return {
    items: list.items.map(toPlayerEntry).filter((entry) => entry !== null),
    page: num(list.page),
    totalPages: num(list.totalPages),
    totalElements: num(list.totalElements),
    me: toPlayerMe(raw.me),
  };
}

const STALE_MS = 30_000;

/** 모양이 이상한 응답(`INVALID_RANKING`)은 다시 불러도 같으니 재시도하지 않는다. 그 밖엔 앱 기본 규칙. */
export function retryRanking(failureCount: number, error: unknown): boolean {
  return error instanceof Error && error.message === 'INVALID_RANKING'
    ? false
    : shouldRetry(failureCount, error);
}

/**
 * 쪽·기간이 바뀌는 동안 이전 목록을 남긴다. 단, **마지막 자리(쪽·기간)만 다를 때**다: 앞자리(종류·회원 번호·범위)가
 * 하나라도 다르면 남기지 않는다. 계정을 바꿨거나 개인↔교내를 옮겼는데 이전 목록·"내 순위"가 보이면 틀린 정보다.
 * 키의 세 번째 자리가 회원 번호다.
 */
function keepWhenOnlyLastPartChanged(key: readonly unknown[]) {
  const stem = JSON.stringify(key.slice(0, -1));
  return <T>(
    previous: T | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ) =>
    previousQuery && JSON.stringify(previousQuery.queryKey.slice(0, -1)) === stem
      ? previous
      : undefined;
}

/** `fresh`: 화면에 들어올 때마다 다시 부른다(캐시된 값은 불러오는 동안만 보인다). 쿼리 키는 그대로라 캐시는 공유한다. */
export interface RankingQueryOptions {
  fresh?: boolean;
}

export function useSchoolRanking(period: RankingPeriod, options?: RankingQueryOptions) {
  const userId = useAuth().auth?.userId ?? null;
  const queryKey = ['ranking', 'schools', userId, period] as const;
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => getSchoolRanking(period, signal),
    staleTime: options?.fresh ? 0 : STALE_MS,
    retry: retryRanking,
    placeholderData: keepWhenOnlyLastPartChanged(queryKey),
  });
}

/** `page`는 0부터. */
export function usePlayerRanking(scope: PlayerScope, page: number, options?: RankingQueryOptions) {
  const userId = useAuth().auth?.userId ?? null;
  const queryKey = ['ranking', 'players', userId, scope, page] as const;
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => getPlayerRanking(scope, page, signal),
    staleTime: options?.fresh ? 0 : STALE_MS,
    retry: retryRanking,
    placeholderData: keepWhenOnlyLastPartChanged(queryKey),
  });
}
