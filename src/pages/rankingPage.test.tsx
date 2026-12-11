import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking, testSchool, testSchoolEntry } from '@/features/ranking/testing';
import { api } from '@/shared/api';
import { RankingPage } from './RankingPage';

afterEach(() => vi.restoreAllMocks());

const schoolBody = {
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames: 50,
  },
  ranking: [testSchoolEntry(1, 1), testSchoolEntry(2, 2)],
  me: testSchoolEntry(2, 2),
};
const playerBody = {
  ranking: {
    items: [{ rank: 1, nickname: '윷꾼2', university: testSchool(1), mmr: 1100, games: 9 }],
    page: 0,
    size: 20,
    totalElements: 1,
    totalPages: 1,
  },
  me: { rank: 5, mmr: 1000, games: 3 },
};

function mockServer() {
  return vi
    .spyOn(api, 'get')
    .mockImplementation(async (url: string) =>
      url === '/api/rankings/universities' ? schoolBody : playerBody,
    );
}
const callsTo = (get: ReturnType<typeof mockServer>, url: string) =>
  get.mock.calls.filter(([called]) => called === url).map(([, options]) => options);

describe('랭킹 화면', () => {
  it('기본은 학교 탭·이번 시즌이고 로비로 돌아가는 링크가 있다', async () => {
    const get = mockServer();
    renderRanking(<RankingPage />);

    expect(screen.getByRole('heading', { level: 1, name: '랭킹' })).toBeInTheDocument();
    const tabs = within(screen.getByRole('navigation', { name: '랭킹 종류' }));
    expect(tabs.getByRole('link', { name: '학교' })).toHaveAttribute('aria-current', 'page');
    expect(tabs.getByRole('link', { name: '개인' })).not.toHaveAttribute('aria-current');
    const periods = within(screen.getByRole('navigation', { name: '기간' }));
    expect(periods.getByRole('link', { name: '이번 시즌' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: /로비로/ })).toHaveAttribute('href', '/lobby');
    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(callsTo(get, '/api/rankings/universities')[0]).toMatchObject({
      query: { period: 'season' },
    });
    await waitFor(() => expect(document.title).toBe('랭킹 · 윱놀이'));
  });

  it('탭 링크는 이전 탭의 기간·쪽을 가져가지 않는다', () => {
    mockServer();
    renderRanking(<RankingPage />, { route: '/ranking?period=week' });

    const tabs = within(screen.getByRole('navigation', { name: '랭킹 종류' }));
    expect(tabs.getByRole('link', { name: '학교' })).toHaveAttribute('href', '/ranking');
    expect(tabs.getByRole('link', { name: '개인' })).toHaveAttribute(
      'href',
      '/ranking?tab=players',
    );
    expect(tabs.getByRole('link', { name: '교내' })).toHaveAttribute('href', '/ranking?tab=mates');
  });

  it('"이번 주"를 누르면 주 단위로 다시 불러온다', async () => {
    const get = mockServer();
    renderRanking(<RankingPage />);
    await screen.findAllByRole('listitem');
    const week = screen.getByRole('link', { name: '이번 주' });
    expect(week).toHaveAttribute('href', '/ranking?period=week');

    await userEvent.click(week);

    await waitFor(() =>
      expect(callsTo(get, '/api/rankings/universities').at(-1)).toMatchObject({
        query: { period: 'week' },
      }),
    );
    expect(screen.getByRole('link', { name: '이번 주' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '이번 시즌' })).not.toHaveAttribute('aria-current');
  });

  it('개인 탭에는 기간 링크가 없고 전체 범위로 부른다', async () => {
    const get = mockServer();
    renderRanking(<RankingPage />, { route: '/ranking?tab=players' });

    expect(await screen.findByText('내 순위 5위 · MMR 1000 · 반영 3판')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '기간' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: '랭킹 종류' })).getByRole('link', {
        name: '개인',
      }),
    ).toHaveAttribute('aria-current', 'page');
    expect(callsTo(get, '/api/rankings/users')[0]).toMatchObject({
      query: { scope: 'all', page: 0, size: 20 },
    });
  });

  it('교내 탭은 학교 범위, 주소의 쪽(1부터)을 0부터로 바꿔 부른다', async () => {
    const get = mockServer();
    renderRanking(<RankingPage />, { route: '/ranking?tab=mates&page=2' });

    await screen.findByRole('heading', { name: '교내 랭킹' });

    expect(callsTo(get, '/api/rankings/users')[0]).toMatchObject({
      query: { scope: 'school', page: 1, size: 20 },
    });
  });

  it('이상한 주소는 학교 탭·이번 시즌으로 그린다', async () => {
    const get = mockServer();
    renderRanking(<RankingPage />, { route: '/ranking?tab=x&period=year&page=-3' });

    expect(await screen.findAllByRole('listitem')).toHaveLength(2);
    expect(callsTo(get, '/api/rankings/universities')[0]).toMatchObject({
      query: { period: 'season' },
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('탭을 눌러 개인 탭으로 옮긴다', async () => {
    mockServer();
    renderRanking(<RankingPage />);
    await screen.findAllByRole('listitem');

    await userEvent.click(
      within(screen.getByRole('navigation', { name: '랭킹 종류' })).getByRole('link', {
        name: '개인',
      }),
    );

    expect(await screen.findByRole('heading', { name: '개인 랭킹' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: '기간' })).not.toBeInTheDocument();
  });

  it('개인 탭에서 교내 탭으로 옮기면 교내 응답이 오기 전까지 전체 목록과 내 순위를 보이지 않는다', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (_url: string, options) =>
      (options as { query: { scope: string } }).query.scope === 'all'
        ? playerBody
        : new Promise(() => {}),
    );
    renderRanking(<RankingPage />, { route: '/ranking?tab=players' });
    expect(await screen.findByText('내 순위 5위 · MMR 1000 · 반영 3판')).toBeInTheDocument();

    await userEvent.click(
      within(screen.getByRole('navigation', { name: '랭킹 종류' })).getByRole('link', {
        name: '교내',
      }),
    );

    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(screen.queryByText(/내 순위 5위/)).not.toBeInTheDocument();
    expect(screen.queryByText('윷꾼2')).not.toBeInTheDocument();
  });
});
