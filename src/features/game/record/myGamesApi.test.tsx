import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/authContext';
import { api, createQueryClient } from '@/shared/api';
import { getMyGames, useMyGames } from './myGamesApi';

const item = (over: Record<string, unknown> = {}) => ({
  gameId: 'g1',
  mode: 'QUICK',
  result: 'WIN',
  endReason: 'COMPLETED',
  finishedPieces: 4,
  mmrDelta: 16,
  schoolCounted: true,
  opponent: {
    nickname: '이모b',
    university: { id: 2, name: '가야대학교', shortName: '가야대', primaryColor: '#1D4ED8' },
    finishedPieces: 1,
  },
  endedAt: '2026-12-12T12:00:00Z',
  ...over,
});
const body = (items: unknown, over: Record<string, unknown> = {}) => ({
  items,
  page: 0,
  size: 10,
  totalElements: 1,
  totalPages: 1,
  ...over,
});

afterEach(() => vi.restoreAllMocks());

describe('getMyGames', () => {
  it('서버의 전적 한 쪽을 화면이 쓰는 모양으로 읽는다', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValue(body([item()], { totalElements: 25, totalPages: 3 }));

    const page = await getMyGames(1);

    expect(get).toHaveBeenCalledWith('/api/games/me', {
      signal: undefined,
      query: { page: 1, size: 10 },
    });
    expect(page).toEqual({
      items: [
        {
          gameId: 'g1',
          result: 'WIN',
          mode: 'QUICK',
          endReason: 'COMPLETED',
          mmrDelta: 16,
          opponentNickname: '이모b',
          opponentSchool: '가야대',
          endedAt: '2026-12-12T12:00:00Z',
        },
      ],
      page: 0,
      totalPages: 3,
      totalElements: 25,
    });
  });

  it('상대 학교·점수 변동이 없거나 모르는 종류·이유면 null이다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      body([
        item({
          mode: 'TEAM',
          endReason: 'UNKNOWN',
          mmrDelta: null,
          opponent: { nickname: null, university: null },
          endedAt: null,
        }),
      ]),
    );

    const [game] = (await getMyGames(0)).items;

    expect(game).toMatchObject({
      mode: null,
      endReason: null,
      mmrDelta: null,
      opponentNickname: null,
      opponentSchool: null,
      endedAt: null,
    });
  });

  it('판 번호나 승패가 없는 줄은 버린다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      body([item({ gameId: undefined }), item({ result: 'DRAW' }), null, item({ gameId: 'ok' })]),
    );

    expect((await getMyGames(0)).items.map((game) => game.gameId)).toEqual(['ok']);
  });

  it.each([[[]], [null], [{ totalElements: 1 }], [body('x')]])(
    '모양이 이상한 응답(%j)은 INVALID_HISTORY',
    async (response) => {
      vi.spyOn(api, 'get').mockResolvedValue(response);

      await expect(getMyGames(0)).rejects.toThrow('INVALID_HISTORY');
    },
  );
});

describe('useMyGames', () => {
  it('화면의 쪽(1부터)을 서버의 쪽(0부터)으로 바꿔 부른다', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(body([item()]));
    const client = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthContext
          value={{
            status: 'ready',
            auth: {
              userId: 7,
              nickname: 'n',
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

    const { result } = renderHook(() => useMyGames(2), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());

    expect(get.mock.calls[0][1]).toMatchObject({ query: { page: 1, size: 10 } });
    expect(client.getQueryCache().find({ queryKey: ['my-games', 7, 2] })).toBeDefined();
  });

  it('쪽을 넘기는 동안은 이전 쪽을 남기고, 회원이 바뀌면 앞 사람의 목록을 남기지 않는다', async () => {
    let pending = false;
    vi.spyOn(api, 'get').mockImplementation(() =>
      pending ? new Promise(() => {}) : Promise.resolve(body([item()])),
    );
    const client = createQueryClient();
    let userId = 7;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthContext
          value={{
            status: 'ready',
            auth: {
              userId,
              nickname: 'n',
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
    const { result, rerender } = renderHook(({ page }) => useMyGames(page), {
      wrapper,
      initialProps: { page: 1 },
    });
    await waitFor(() => expect(result.current.data).toBeDefined());

    pending = true;
    rerender({ page: 2 });
    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data?.items[0].gameId).toBe('g1');

    // 다른 탭에서 계정이 바뀐 뒤의 토큰 갱신: 캐시를 비워도 화면은 그대로 붙어 있다.
    userId = 8;
    client.clear();
    rerender({ page: 2 });
    expect(result.current.data).toBeUndefined();
  });
});
