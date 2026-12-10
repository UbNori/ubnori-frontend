import { api } from '@/shared/api';
import type { MatchInfo } from '../game/protocol';

export interface QueueStatus {
  status: 'NONE' | 'WAITING' | 'MATCHED';
  waitedSeconds: number;
  match: MatchInfo | null;
}

export interface RoomStatus {
  status: 'NONE' | 'OPEN' | 'MATCHED';
  code: string | null;
  expiresInSeconds: number | null;
  match: MatchInfo | null;
}

/** 친선전 초대 코드: 6자, 헷갈리는 `I L O 0 1`을 뺀 31글자(백엔드 `RoomCodes`와 같다). */
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** 서버는 대소문자·공백을 가리지 않는다. 보내기 전에 공백을 모두 빼고 대문자로 바꾼다. */
export function normalizeRoomCode(input: string): string {
  return input.replace(/\s/gu, '').toUpperCase();
}

export function isRoomCodeShape(code: string): boolean {
  return (
    code.length === ROOM_CODE_LENGTH && [...code].every((char) => ROOM_CODE_ALPHABET.includes(char))
  );
}

function asObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asMatch(value: unknown): MatchInfo | null {
  const match = asObject(value);
  return typeof match.gameId === 'string' ? (match as unknown as MatchInfo) : null;
}

/** 서버 응답을 다듬는다. 알려진 상태가 아니거나, `MATCHED`인데 판 정보가 없으면 "없음"으로 본다. */
function toQueue(body: unknown): QueueStatus {
  const raw = asObject(body);
  const match = asMatch(raw.match);
  const waitedSeconds = typeof raw.waitedSeconds === 'number' ? raw.waitedSeconds : 0;
  if (raw.status === 'WAITING') {
    return { status: 'WAITING', waitedSeconds, match: null };
  }
  if (raw.status === 'MATCHED' && match) {
    return { status: 'MATCHED', waitedSeconds, match };
  }
  return { status: 'NONE', waitedSeconds: 0, match: null };
}

function toRoom(body: unknown): RoomStatus {
  const raw = asObject(body);
  const match = asMatch(raw.match);
  const code = typeof raw.code === 'string' ? raw.code : null;
  const expiresInSeconds = typeof raw.expiresInSeconds === 'number' ? raw.expiresInSeconds : null;
  if (raw.status === 'OPEN') {
    return { status: 'OPEN', code, expiresInSeconds, match: null };
  }
  if (raw.status === 'MATCHED' && match) {
    return { status: 'MATCHED', code: null, expiresInSeconds: null, match };
  }
  return { status: 'NONE', code: null, expiresInSeconds: null, match: null };
}

/** 빠른 대전 줄에 선다. 이미 서 있으면 그대로, 서자마자 짝이 맞으면 `MATCHED`. */
export async function joinQueue(): Promise<QueueStatus> {
  return toQueue(await api.post<unknown>('/api/matches/queue'));
}

/** 줄에서 나온다. 응답이 `MATCHED`면 취소가 늦어 이미 판이 만들어진 것이다. */
export async function leaveQueue(): Promise<QueueStatus> {
  return toQueue(await api.delete<unknown>('/api/matches/queue'));
}

export async function getQueue(signal?: AbortSignal): Promise<QueueStatus> {
  return toQueue(await api.get<unknown>('/api/matches/queue', { signal }));
}

export async function createRoom(): Promise<RoomStatus> {
  return toRoom(await api.post<unknown>('/api/rooms'));
}

/** 코드로 입장한다. 응답이 곧바로 `MATCHED`다. */
export async function joinRoom(code: string): Promise<RoomStatus> {
  return toRoom(await api.post<unknown>(`/api/rooms/${encodeURIComponent(code)}/join`));
}

export async function getMyRoom(signal?: AbortSignal): Promise<RoomStatus> {
  return toRoom(await api.get<unknown>('/api/rooms/mine', { signal }));
}

/** 내 방을 닫는다. 응답이 `MATCHED`면 닫기가 늦어 이미 판이 시작된 것이다. */
export async function closeRoom(): Promise<RoomStatus> {
  return toRoom(await api.delete<unknown>('/api/rooms/mine'));
}
