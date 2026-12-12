import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '@/features/auth/authContext';
import { api, ApiError, createQueryClient } from '@/shared/api';
import {
  getPlayerRanking,
  getSchoolRanking,
  useSchoolRanking,
  usePlayerRanking,
  type RankingPeriod,
} from './rankingApi';

afterEach(() => vi.restoreAllMocks());

const school = (id: number, over: Record<string, unknown> = {}) => ({
  id,
  name: `학교${id}대학교`,
  shortName: `학교${id}`,
  primaryColor: '#1D4ED8',
  symbolUrl: null,
  ...over,
});
const entry = (id: number, rank: number | null, over: Record<string, unknown> = {}) => ({
  rank,
  university: school(id),
  wins: 10,
  losses: 5,
  games: 15,
  winRate: 0.6667,
  ...over,
});
const schoolBody = (over: Record<string, unknown> = {}) => ({
  period: {
    kind: 'WEEK',
    start: '2026-12-06T15:00:00Z',
    end: '2026-12-13T15:00:00Z',
    minGames: 20,
  },
  ranking: [entry(1, 1), entry(2, 2), entry(3, null, { games: 1, winRate: 1 })],
  me: entry(2, 2),
  ...over,
});
const playerBody = (over: Record<string, unknown> = {}) => ({
  ranking: {
    items: [
      { rank: 1, nickname: '윷꾼', university: school(1), mmr: 1100, games: 9 },
      { rank: 2, nickname: '무소속', university: null, mmr: 1050, games: 3 },
    ],
    page: 0,
    size: 20,
    totalElements: 2,
    totalPages: 1,
  },
  me: { rank: null, mmr: 1000, games: 0 },
  ...over,
});

describe('getSchoolRanking', () => {
  it('기간을 쿼리로 보내고 화면에 필요한 것만 남긴다', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(schoolBody());
    const controller = new AbortController();

    const ranking = await getSchoolRanking('week', controller.signal);

    expect(get).toHaveBeenCalledWith('/api/rankings/universities', {
      signal: controller.signal,
      query: { period: 'week' },
    });
    expect(ranking.minGames).toBe(20);
    expect(ranking.start).toBe('2026-12-06T15:00:00Z');
    expect(ranking.entries.map((e) => e.rank)).toEqual([1, 2, null]);
    expect(ranking.entries[0].university).toMatchObject({ id: 1, shortName: '학교1' });
    expect(ranking.me?.university.id).toBe(2);
  });

  it('me가 null이면 null, period가 없으면 시작·끝·판 수가 null', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(schoolBody({ me: null, period: undefined }));

    const ranking = await getSchoolRanking('season');

    expect(ranking.me).toBeNull();
    expect([ranking.start, ranking.end, ranking.minGames]).toEqual([null, null, null]);
  });

  it('학교 정보가 모자란 항목만 버린다', async () => {
    const broken = entry(9, 3, { university: { id: 9, name: '이름만' } });
    vi.spyOn(api, 'get').mockResolvedValue(schoolBody({ ranking: [entry(1, 1), broken] }));

    const ranking = await getSchoolRanking('season');

    expect(ranking.entries).toHaveLength(1);
  });

  it('숫자가 아닌 값은 0으로, 순위가 숫자가 아니면 순위 없음으로 읽는다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      schoolBody({ ranking: [entry(1, null, { rank: '1', wins: 'x', winRate: null })] }),
    );

    const [first] = (await getSchoolRanking('season')).entries;

    expect(first).toMatchObject({ rank: null, wins: 0, winRate: 0 });
  });

  it('ranking이 배열이 아니거나 객체가 아니면 INVALID_RANKING', async () => {
    for (const body of [schoolBody({ ranking: 'x' }), null, []]) {
      vi.spyOn(api, 'get').mockResolvedValue(body);
      await expect(getSchoolRanking('season')).rejects.toThrow('INVALID_RANKING');
    }
  });
});

describe('getPlayerRanking', () => {
  it('범위·쪽(0부터)·크기를 쿼리로 보내고 정리한다', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(playerBody());

    const ranking = await getPlayerRanking('school', 2);

    expect(get).toHaveBeenCalledWith('/api/rankings/users', {
      signal: undefined,
      query: { scope: 'school', page: 2, size: 20 },
    });
    expect(ranking).toMatchObject({ page: 0, totalPages: 1, totalElements: 2 });
    expect(ranking.me).toEqual({ rank: null, mmr: 1000, games: 0 });
    expect(ranking.items[0]).toMatchObject({ rank: 1, nickname: '윷꾼', mmr: 1100, games: 9 });
    expect(ranking.items[0].university?.shortName).toBe('학교1');
    expect(ranking.items[1].university).toBeNull();
  });

  it('순위가 양의 정수가 아닌 항목은 버린다("0위"가 보이면 안 된다)', async () => {
    const body = playerBody();
    (body.ranking.items as unknown[]).push(
      { rank: 0, nickname: '영위', mmr: 1, games: 1 },
      { rank: '3', nickname: '문자', mmr: 1, games: 1 },
      { nickname: '없음', mmr: 1, games: 1 },
      { rank: 2.5, nickname: '소수', mmr: 1, games: 1 },
    );
    vi.spyOn(api, 'get').mockResolvedValue(body);

    const ranking = await getPlayerRanking('all', 0);

    expect(ranking.items.map((item) => item.nickname)).toEqual(['윷꾼', '무소속']);
  });

  it('닉네임이 문자열이 아닌 항목은 버리고 me가 없으면 null', async () => {
    const body = playerBody({ me: null });
    (body.ranking.items as unknown[]).push({ rank: 3, nickname: 5, mmr: 1, games: 1 });
    vi.spyOn(api, 'get').mockResolvedValue(body);

    const ranking = await getPlayerRanking('all', 0);

    expect(ranking.items).toHaveLength(2);
    expect(ranking.me).toBeNull();
  });

  it('ranking.items가 배열이 아니면 INVALID_RANKING', async () => {
    for (const body of [playerBody({ ranking: { items: 'x' } }), playerBody({ ranking: null })]) {
      vi.spyOn(api, 'get').mockResolvedValue(body);
      await expect(getPlayerRanking('all', 0)).rejects.toThrow('INVALID_RANKING');
    }
  });
});

describe('랭킹 쿼리 훅', () => {
  const authState = (userId: number | null): AuthState => ({
    status: 'ready',
    auth:
      userId === null
        ? null
        : {
            userId,
            nickname: `회원${userId}`,
            accountStatus: 'ACTIVE',
            accessToken: 't',
            tokenType: 'Bearer',
            expiresIn: 1800,
          },
    role: null,
    restoreError: null,
  });

  function setup<Props>(useHook: (props: Props) => unknown, initial: Props, userId = 1) {
    const client = createQueryClient();
    const holder = { userId };
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthContext value={authState(holder.userId)}>{children}</AuthContext>
      </QueryClientProvider>
    );
    const view = renderHook(useHook as (props: Props) => never, { wrapper, initialProps: initial });
    return {
      view,
      switchTo(next: number, props: Props) {
        holder.userId = next;
        view.rerender(props);
      },
    };
  }

  const useSchools = (period: RankingPeriod) => useSchoolRanking(period);

  it('계정을 바꾸면 앞 사람의 데이터를 보여 주지 않고 다시 부른다', async () => {
    let resolveSecond: (value: unknown) => void = () => {};
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValueOnce(schoolBody({ me: entry(1, 1) }))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveSecond = resolve;
          }),
      );
    const { view, switchTo } = setup(useSchools, 'season' as RankingPeriod, 1);
    await waitFor(() => expect(view.result.current).toMatchObject({ isSuccess: true }));
    expect(
      (view.result.current as { data: { me: { university: { id: number } } } }).data.me,
    ).toMatchObject({ university: { id: 1 } });

    switchTo(2, 'season');

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect((view.result.current as { data: unknown }).data).toBeUndefined();
    resolveSecond(schoolBody({ me: entry(7, 4) }));
    await waitFor(() =>
      expect(
        (view.result.current as { data: { me: { university: { id: number } } } }).data.me,
      ).toMatchObject({ university: { id: 7 } }),
    );
  });

  it('같은 회원이 기간을 바꾸면 새 응답이 올 때까지 이전 목록을 남긴다', async () => {
    let resolveWeek: (value: unknown) => void = () => {};
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce(schoolBody())
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveWeek = resolve;
          }),
      );
    const { view, switchTo } = setup(useSchools, 'season' as RankingPeriod, 1);
    await waitFor(() => expect(view.result.current).toMatchObject({ isSuccess: true }));

    switchTo(1, 'week');

    await waitFor(() =>
      expect(view.result.current).toMatchObject({ isPlaceholderData: true, isFetching: true }),
    );
    expect((view.result.current as { data: { entries: unknown[] } }).data.entries).toHaveLength(3);
    resolveWeek(schoolBody({ ranking: [entry(5, 1)], me: null }));
    await waitFor(() =>
      expect((view.result.current as { data: { entries: unknown[] } }).data.entries).toHaveLength(
        1,
      ),
    );
  });

  it('개인 랭킹 훅도 회원이 바뀌면 이전 데이터를 남기지 않는다', async () => {
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce(playerBody())
      .mockImplementationOnce(() => new Promise(() => {}));
    const { view, switchTo } = setup(
      ({ page }: { page: number }) => usePlayerRanking('all', page),
      { page: 0 },
      1,
    );
    await waitFor(() => expect(view.result.current).toMatchObject({ isSuccess: true }));

    switchTo(2, { page: 0 });

    await waitFor(() => expect(view.result.current).toMatchObject({ isFetching: true }));
    expect((view.result.current as { data: unknown }).data).toBeUndefined();
  });

  it('서버 오류는 isError가 되고 INVALID_RANKING은 다시 시도하지 않는다', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue([]);
    const { view } = setup(useSchools, 'season' as RankingPeriod, 1);

    await waitFor(() => expect(view.result.current).toMatchObject({ isError: true }));
    expect(get).toHaveBeenCalledTimes(1);

    get.mockRejectedValue(new ApiError(400, 'INVALID_INPUT', '잘못된 요청이에요.'));
    const second = setup(useSchools, 'week' as RankingPeriod, 1);
    await waitFor(() => expect(second.view.result.current).toMatchObject({ isError: true }));
  });
});

describe('랭킹 훅의 fresh 옵션', () => {
  const wrapperOf = (client: ReturnType<typeof createQueryClient>) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return (
        <QueryClientProvider client={client}>
          <AuthContext
            value={{
              status: 'ready',
              auth: {
                userId: 1,
                nickname: '윷꾼',
                accountStatus: 'ACTIVE',
                accessToken: 't',
                tokenType: 'Bearer',
                expiresIn: 1800,
              },
              role: null,
              restoreError: null,
            }}
          >
            {children}
          </AuthContext>
        </QueryClientProvider>
      );
    };
  const schoolWith = (rank: number) => ({
    ...schoolBody(),
    ranking: [entry(1, rank)],
    me: entry(1, rank),
  });
  const playerKey = ['ranking', 'players', 1, 'all', 0];
  const schoolKey = ['ranking', 'schools', 1, 'season'];

  it('학교 순위: fresh가 없으면 캐시를 믿고 부르지 않는다', async () => {
    const client = createQueryClient();
    client.setQueryData(schoolKey, {
      entries: [],
      me: null,
      start: null,
      end: null,
      minGames: null,
    });
    const get = vi.spyOn(api, 'get').mockResolvedValue(schoolWith(1));

    renderHook(() => useSchoolRanking('season'), { wrapper: wrapperOf(client) });
    await Promise.resolve();

    expect(get).not.toHaveBeenCalled();
  });

  it('학교 순위: fresh면 캐시 값을 먼저 보이고 다시 불러 값이 바뀐다', async () => {
    const client = createQueryClient();
    client.setQueryData(schoolKey, {
      entries: [],
      me: null,
      start: null,
      end: null,
      minGames: null,
    });
    const get = vi.spyOn(api, 'get').mockResolvedValue(schoolWith(1));

    const { result } = renderHook(() => useSchoolRanking('season', { fresh: true }), {
      wrapper: wrapperOf(client),
    });

    expect(result.current.data?.me).toBeNull();
    await waitFor(() => expect(result.current.data?.me?.rank).toBe(1));
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('개인 순위: fresh가 없으면 부르지 않고, fresh면 다시 부른다', async () => {
    const client = createQueryClient();
    const cached = { items: [], page: 0, totalPages: 0, totalElements: 0, me: null };
    client.setQueryData(playerKey, cached);
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValue(playerBody({ me: { rank: 5, mmr: 1032, games: 9 } }));

    renderHook(() => usePlayerRanking('all', 0), { wrapper: wrapperOf(client) });
    await Promise.resolve();
    expect(get).not.toHaveBeenCalled();

    const { result } = renderHook(() => usePlayerRanking('all', 0, { fresh: true }), {
      wrapper: wrapperOf(client),
    });
    expect(result.current.data?.me).toBeNull();
    await waitFor(() => expect(result.current.data?.me?.rank).toBe(5));
    expect(get).toHaveBeenCalledTimes(1);
  });
});
