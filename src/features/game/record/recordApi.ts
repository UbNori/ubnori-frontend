import { useQuery } from '@tanstack/react-query';
import type { SchoolLook } from '@/features/university/api';
import { api, isApiError } from '@/shared/api';
import { shouldRetry } from '@/shared/api/queryClient';
import type { GameMode } from '../protocol';

/** 판이 끝난 직후엔 기록이 아직 저장되지 않아 404가 난다. 이 404만 이 간격으로 이 횟수까지 다시 부른다. */
export const RECORD_RETRY_MS = 2000;
export const RECORD_NOT_YET_RETRIES = 8;

export interface RecordPlayer {
  seat: number;
  nickname: string;
  university: SchoolLook | null;
  finishedPieces: number;
  /** 이 판의 MMR 증감. 점수에 넣지 않은 판이면 null. */
  mmrDelta: number | null;
  /** 이 판이 이 사람의 학교 기록에 들어갔다. 점수에 안 넣은 판·학교 없음·주/시즌 한도 초과면 false. */
  schoolCounted: boolean;
}

export interface GameRecord {
  /** 모르는 값이면 null. */
  mode: GameMode | null;
  mySeat: number;
  players: RecordPlayer[];
}

export interface RecordState {
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
  record: GameRecord | null;
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function toSchool(value: unknown): SchoolLook | null {
  const school = asObject(value);
  return typeof school.name === 'string' && typeof school.shortName === 'string'
    ? (school as unknown as SchoolLook)
    : null;
}

function toPlayer(value: unknown): RecordPlayer {
  const raw = asObject(value);
  return {
    seat: typeof raw.seat === 'number' ? raw.seat : -1,
    nickname: typeof raw.nickname === 'string' ? raw.nickname : '',
    university: toSchool(raw.university),
    finishedPieces: typeof raw.finishedPieces === 'number' ? raw.finishedPieces : 0,
    mmrDelta: typeof raw.mmrDelta === 'number' ? raw.mmrDelta : null,
    schoolCounted: raw.schoolCounted === true,
  };
}

/** 끝난 판의 상세를 부르고 화면에 필요한 것만 남긴다. 모양이 이상하면 `INVALID_RECORD`. */
export async function getGameRecord(gameId: string, signal?: AbortSignal): Promise<GameRecord> {
  const body = await api.get<unknown>(`/api/games/${encodeURIComponent(gameId)}`, { signal });
  const raw = asObject(body);
  if (!Array.isArray(raw.players) || typeof raw.mySeat !== 'number') {
    throw new Error('INVALID_RECORD');
  }
  return {
    mode: raw.mode === 'QUICK' || raw.mode === 'FRIENDLY' ? raw.mode : null,
    mySeat: raw.mySeat,
    players: raw.players.map(toPlayer),
  };
}

/** 내 점수 변동. 점수에 넣지 않은 판이면 null, 기록에 내 자리가 없으면 undefined(알 수 없음). */
export function myDelta(record: GameRecord): number | null | undefined {
  return record.players.find((player) => player.seat === record.mySeat)?.mmrDelta;
}

/** 이 판이 내 학교 기록에 들어갔는지. 기록에 내 자리가 없으면 undefined(알 수 없음). */
export function mySchoolCounted(record: GameRecord): boolean | undefined {
  return record.players.find((player) => player.seat === record.mySeat)?.schoolCounted;
}

/** 끝난 판의 기록. `enabled`가 거짓이면(판이 아직 안 끝남) 요청하지 않는다. */
export function useGameRecord(gameId: string, enabled: boolean): RecordState {
  const query = useQuery({
    queryKey: ['game-record', gameId],
    queryFn: ({ signal }) => getGameRecord(gameId, signal),
    enabled,
    staleTime: Infinity,
    retry: (failureCount, error) =>
      isApiError(error, 'GAME_NOT_FOUND') && error.status === 404
        ? failureCount < RECORD_NOT_YET_RETRIES
        : shouldRetry(failureCount, error),
    retryDelay: RECORD_RETRY_MS,
  });
  if (!enabled) {
    return { status: 'idle', record: null };
  }
  if (query.data) {
    return { status: 'ready', record: query.data };
  }
  return { status: query.isError ? 'unavailable' : 'loading', record: null };
}
