import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, createQueryClient } from '@/shared/api';
import {
  getGameRecord,
  myDelta,
  mySchoolCounted,
  RECORD_NOT_YET_RETRIES,
  RECORD_RETRY_MS,
  useGameRecord,
  type GameRecord,
} from './recordApi';

const school = {
  id: 2,
  name: '새빛대학교',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};
const player = (seat: number, over: Record<string, unknown> = {}) => ({
  seat,
  nickname: seat === 0 ? '윷꾼검사' : '봇상대',
  university: school,
  finishedPieces: 4,
  result: seat === 0 ? 'WIN' : 'LOSE',
  mmrDelta: seat === 0 ? 16 : -16,
  schoolCounted: seat === 0,
  ...over,
});
const detail = (over: Record<string, unknown> = {}) => ({
  gameId: 'g1',
  mode: 'QUICK',
  endReason: 'COMPLETED',
  mySeat: 0,
  players: [player(0), player(1)],
  moves: [],
  ...over,
});
const notYet = () => new ApiError(404, 'GAME_NOT_FOUND', '없는 게임이에요.');

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('getGameRecord', () => {
  it('게임 번호를 인코딩해 상세를 부르고 필요한 것만 남긴다', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(detail());

    const record = await getGameRecord('a/b c');

    expect(get).toHaveBeenCalledWith('/api/games/a%2Fb%20c', { signal: undefined });
    expect(record).toEqual({
      mode: 'QUICK',
      mySeat: 0,
      players: [
        {
          seat: 0,
          nickname: '윷꾼검사',
          university: school,
          finishedPieces: 4,
          mmrDelta: 16,
          schoolCounted: true,
        },
        {
          seat: 1,
          nickname: '봇상대',
          university: school,
          finishedPieces: 4,
          mmrDelta: -16,
          schoolCounted: false,
        },
      ],
    });
  });

  it('학교가 없거나 숫자 아닌 값은 안전한 기본값으로 다듬는다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      detail({
        mode: 'SOMETHING_NEW',
        players: [
          player(0, { university: null, finishedPieces: 'x', mmrDelta: undefined }),
          player(1, { university: 'bad', mmrDelta: null }),
        ],
      }),
    );

    const record = await getGameRecord('g1');

    expect(record.mode).toBeNull();
    expect(record.players[0]).toMatchObject({
      university: null,
      finishedPieces: 0,
      mmrDelta: null,
    });
    expect(record.players[1]).toMatchObject({ university: null, mmrDelta: null });
  });

  it('schoolCounted는 true일 때만 true다(없거나 문자열이면 false)', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      detail({
        players: [player(0, { schoolCounted: undefined }), player(1, { schoolCounted: 'true' })],
      }),
    );

    const record = await getGameRecord('g1');

    expect(record.players.map((p) => p.schoolCounted)).toEqual([false, false]);
  });

  it('players가 배열이 아니거나 mySeat이 숫자가 아니거나 객체가 아니면 INVALID_RECORD', async () => {
    for (const body of [detail({ players: 'x' }), detail({ mySeat: '0' }), null, []]) {
      vi.spyOn(api, 'get').mockResolvedValue(body);
      await expect(getGameRecord('g1')).rejects.toThrow('INVALID_RECORD');
    }
  });
});

describe('myDelta', () => {
  const record = (mmrDelta: number | null): GameRecord => ({
    mode: 'QUICK',
    mySeat: 1,
    players: [
      {
        seat: 0,
        nickname: 'a',
        university: null,
        finishedPieces: 0,
        mmrDelta: 7,
        schoolCounted: false,
      },
      {
        seat: 1,
        nickname: 'b',
        university: null,
        finishedPieces: 0,
        mmrDelta,
        schoolCounted: false,
      },
    ],
  });

  it('내 자리 선수의 점수 변동이다', () => {
    expect(myDelta(record(-12))).toBe(-12);
    expect(myDelta(record(0))).toBe(0);
  });

  it('점수에 넣지 않은 판은 null', () => {
    expect(myDelta(record(null))).toBeNull();
  });

  it('기록에 내 자리가 없으면 undefined(알 수 없음)', () => {
    expect(myDelta({ ...record(3), mySeat: 5 })).toBeUndefined();
  });
});

describe('mySchoolCounted', () => {
  const record = (schoolCounted: boolean): GameRecord => ({
    mode: 'QUICK',
    mySeat: 1,
    players: [
      {
        seat: 0,
        nickname: 'a',
        university: null,
        finishedPieces: 0,
        mmrDelta: 7,
        schoolCounted: !schoolCounted,
      },
      { seat: 1, nickname: 'b', university: null, finishedPieces: 0, mmrDelta: 7, schoolCounted },
    ],
  });

  it('내 자리 선수의 값이다(상대 값이 아니다)', () => {
    expect(mySchoolCounted(record(true))).toBe(true);
    expect(mySchoolCounted(record(false))).toBe(false);
  });

  it('기록에 내 자리가 없으면 undefined', () => {
    expect(mySchoolCounted({ ...record(true), mySeat: 5 })).toBeUndefined();
  });
});

describe('useGameRecord', () => {
  function useRecordFor({ id, on }: { id: string; on: boolean }) {
    return useGameRecord(id, on);
  }
  function useIt(gameId: string, enabled: boolean) {
    const client = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return renderHook(useRecordFor, { wrapper, initialProps: { id: gameId, on: enabled } });
  }
  const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

  it('꺼져 있으면 요청 없이 idle', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(detail());

    const { result } = useIt('g1', false);
    await advance(0);

    expect(get).not.toHaveBeenCalled();
    expect(result.current).toEqual({ status: 'idle', record: null });
  });

  it('저장 전 404를 두 번 겪은 뒤 성공하면 loading을 거쳐 ready', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockRejectedValueOnce(notYet())
      .mockRejectedValueOnce(notYet())
      .mockResolvedValue(detail());

    const { result } = useIt('g1', true);
    await advance(0);
    expect(result.current.status).toBe('loading');
    await advance(RECORD_RETRY_MS);
    expect(result.current.status).toBe('loading');
    await advance(RECORD_RETRY_MS);
    await advance(0);
    await advance(10); // 조회 결과가 화면 상태에 반영되는 데 두 번 흘려야 한다.

    expect(get).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe('ready');
    expect(myDelta(result.current.record!)).toBe(16);
  });

  it('404가 계속되면 첫 시도 + 재시도 횟수만큼만 부르고 unavailable', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValue(notYet());

    const { result } = useIt('g1', true);
    await advance(RECORD_RETRY_MS * (RECORD_NOT_YET_RETRIES + 2));

    expect(get).toHaveBeenCalledTimes(RECORD_NOT_YET_RETRIES + 1);
    expect(result.current).toEqual({ status: 'unavailable', record: null });
  });

  it('404가 아닌 4xx는 다시 부르지 않고 바로 unavailable', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValue(new ApiError(403, 'FORBIDDEN', '권한'));

    const { result } = useIt('g1', true);
    await advance(RECORD_RETRY_MS * 3);

    expect(get).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('unavailable');
  });

  it('5xx는 앱 기본 규칙대로 두 번 다시 부른 뒤 unavailable', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValue(new ApiError(500, 'INTERNAL', '서버'));

    const { result } = useIt('g1', true);
    await advance(RECORD_RETRY_MS * 4);

    expect(get).toHaveBeenCalledTimes(3);
    expect(result.current.status).toBe('unavailable');
  });

  it('모양이 이상한 응답은 unavailable(오류로 깨지지 않는다)', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(detail({ players: 'x' }));

    const { result } = useIt('g1', true);
    await advance(RECORD_RETRY_MS * 4);

    expect(result.current).toEqual({ status: 'unavailable', record: null });
  });

  it('다른 판으로 바뀌면 이전 판의 기록이 남지 않는다', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path: string) =>
      path.endsWith('/g1') ? detail({ gameId: 'g1' }) : new Promise(() => {}),
    );

    const { result, rerender } = useIt('g1', true);
    await advance(0);
    expect(result.current.status).toBe('ready');

    rerender({ id: 'g2', on: true });
    await advance(0);

    expect(result.current).toEqual({ status: 'loading', record: null });
  });
});
