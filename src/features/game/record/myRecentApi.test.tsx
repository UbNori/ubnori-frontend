import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from '@/features/auth/authContext';
import { api, createQueryClient } from '@/shared/api';
import { getMyRecent, RECENT_SIZE, summarizeRecent, useMyRecent } from './myRecentApi';

afterEach(() => vi.restoreAllMocks());

const body = (items: unknown) => ({ items, page: 0, size: 10, totalElements: 3, totalPages: 1 });

describe('getMyRecent', () => {
  it('내 전적 첫 쪽을 10개로 부르고 승패만 순서대로 돌려준다', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockResolvedValue(
        body([
          { result: 'WIN' },
          { result: 'LOSE' },
          { result: 'DRAW' },
          {},
          null,
          { result: 'WIN' },
        ]),
      );
    const controller = new AbortController();

    const results = await getMyRecent(controller.signal);

    expect(results).toEqual(['WIN', 'LOSE', 'WIN']);
    expect(RECENT_SIZE).toBe(10);
    expect(get).toHaveBeenCalledWith('/api/games/me', {
      signal: controller.signal,
      query: { page: 0, size: 10 },
    });
  });

  it.each([
    ['본문이 없다', null],
    ['items가 없다', {}],
    ['items가 문자열이다', { items: '문자열' }],
  ])('items가 배열이 아니면 INVALID_RECENT (%s)', async (_name, response) => {
    vi.spyOn(api, 'get').mockResolvedValue(response);

    await expect(getMyRecent()).rejects.toThrow('INVALID_RECENT');
  });
});

describe('summarizeRecent', () => {
  it('판 수·승·패를 센다', () => {
    expect(summarizeRecent(['WIN', 'WIN', 'LOSE'])).toEqual({ games: 3, wins: 2, losses: 1 });
  });

  it('비어 있으면 모두 0', () => {
    expect(summarizeRecent([])).toEqual({ games: 0, wins: 0, losses: 0 });
  });
});

describe('useMyRecent', () => {
  const wrapper =
    (client = createQueryClient(), userId = 1) =>
    ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <AuthContext
          value={{
            status: 'ready',
            auth: {
              userId,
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

  it('응답을 받아 승패 목록을 준다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body([{ result: 'WIN' }]));

    const { result } = renderHook(() => useMyRecent(), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.data).toEqual(['WIN']));
  });

  it('캐시에 값이 있어도 마운트마다 다시 부르고, 응답이 오면 값이 바뀐다', async () => {
    const client = createQueryClient();
    client.setQueryData(['my-recent', 1], ['LOSE']);
    const get = vi.spyOn(api, 'get').mockResolvedValue(body([{ result: 'WIN' }]));

    const { result } = renderHook(() => useMyRecent(), { wrapper: wrapper(client) });

    expect(result.current.data).toEqual(['LOSE']);
    await waitFor(() => expect(result.current.data).toEqual(['WIN']));
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('회원이 다르면 캐시도 다르다', async () => {
    const client = createQueryClient();
    client.setQueryData(['my-recent', 1], ['WIN']);
    vi.spyOn(api, 'get').mockResolvedValue(body([]));

    const { result } = renderHook(() => useMyRecent(), { wrapper: wrapper(client, 2) });

    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data).toEqual([]));
  });
});
