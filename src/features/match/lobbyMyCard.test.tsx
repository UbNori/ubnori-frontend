import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking, testSchoolEntry } from '@/features/ranking/testing';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { LobbyMyCard } from './LobbyMyCard';

afterEach(() => vi.restoreAllMocks());

const schoolBody = (me: unknown = testSchoolEntry(2, 3)) => ({
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames: 50,
  },
  ranking: [],
  me,
});
const playerBody = (me: unknown = { rank: 5, mmr: 1032, games: 9 }) => ({
  ranking: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
  me,
});
const recentBody = (results: string[]) => ({
  items: results.map((result) => ({ result })),
  page: 0,
  size: 10,
  totalElements: results.length,
  totalPages: 1,
});

type Reply = unknown | (() => unknown);
function serve(replies: { schools?: Reply; players?: Reply; recent?: Reply }) {
  const pick = (reply: Reply) => (typeof reply === 'function' ? (reply as () => unknown)() : reply);
  return vi.spyOn(api, 'get').mockImplementation(async (url: string) => {
    if (url === '/api/rankings/universities') return pick(replies.schools ?? schoolBody());
    if (url === '/api/rankings/users') return pick(replies.players ?? playerBody());
    if (url === '/api/games/me') return pick(replies.recent ?? recentBody(['WIN', 'WIN', 'LOSE']));
    throw new Error(`예상 밖 요청 ${url}`);
  });
}
const never = () => new Promise<never>(() => {});
const failure = () => {
  throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청이에요.');
};
const section = () => screen.getByRole('region', { name: '내 카드' });

describe('LobbyMyCard', () => {
  it('닉네임·학교·순위·MMR·최근 승패를 보인다', async () => {
    serve({});
    renderRanking(<LobbyMyCard />, { nickname: '윷꾼검사' });

    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(await screen.findByText('최근 3판 2승 1패')).toBeInTheDocument();
    expect(document.querySelector('.ub-skeleton')).toBeNull();
    expect(section()).toHaveTextContent('윷꾼검사');
    expect(section()).toHaveTextContent('학교2대학교');
  });

  it('마이페이지로 가는 링크가 있고, 값을 못 불러와도 링크는 남는다', async () => {
    serve({ schools: failure, players: failure, recent: failure });
    renderRanking(<LobbyMyCard />, {});

    await screen.findByRole('button', { name: '내 순위 다시 시도' });
    expect(screen.getByRole('link', { name: '마이페이지' })).toHaveAttribute('href', '/me');
  });

  it('10판 미만이면 센 판 수를 그대로 적는다', async () => {
    serve({ recent: recentBody(['LOSE', 'WIN', 'WIN', 'WIN']) });
    renderRanking(<LobbyMyCard />);

    expect(await screen.findByText('최근 4판 3승 1패')).toBeInTheDocument();
  });

  it('순위줄이 아직 오는 중이면 불러오는 중이라 하고, 전적줄은 따로 보인다', async () => {
    serve({ players: never });
    renderRanking(<LobbyMyCard />);

    expect(await screen.findByText('최근 3판 2승 1패')).toBeInTheDocument();
    expect(section()).toHaveTextContent('불러오는 중이에요');
    expect(section().querySelectorAll('.ub-skeleton--bar')).toHaveLength(1);
  });

  it('순위줄이 실패해도 전적줄은 그대로고, 다시 시도는 그 줄만 다시 부른다', async () => {
    let broken = true;
    const get = serve({
      players: () => (broken ? failure() : playerBody()),
    });
    renderRanking(<LobbyMyCard />);

    const retry = await screen.findByRole('button', { name: '내 순위 다시 시도' });
    expect(await screen.findByText('최근 3판 2승 1패')).toBeInTheDocument();
    const recentCalls = () => get.mock.calls.filter(([url]) => url === '/api/games/me').length;
    const before = recentCalls();

    broken = false;
    await userEvent.click(retry);

    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(recentCalls()).toBe(before);
  });

  it('전적줄이 실패하면 그 줄에 다시 시도가 있고 누르면 값이 나온다', async () => {
    let broken = true;
    serve({ recent: () => (broken ? failure() : recentBody(['WIN'])) });
    renderRanking(<LobbyMyCard />);

    const retry = await screen.findByRole('button', { name: '최근 전적 다시 시도' });
    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();

    broken = false;
    await userEvent.click(retry);

    expect(await screen.findByText('최근 1판 1승 0패')).toBeInTheDocument();
  });

  it('실패는 알림으로 읽히고, 다시 시도를 누르면 불러오는 중으로 돌아간다', async () => {
    let attempt = 0;
    serve({
      players: () => {
        attempt += 1;
        return attempt === 1 ? failure() : never();
      },
    });
    renderRanking(<LobbyMyCard />);

    const retry = await screen.findByRole('button', { name: '내 순위 다시 시도' });
    expect(within(section()).getByRole('alert')).toHaveTextContent('불러오지 못했어요');

    await userEvent.click(retry);

    // 실패가 풀려 다시 부르는 동안은 불러오는 중으로 돌아가 버튼이 사라진다(눌렀는데 반응이 없어 보이지 않는다).
    expect(await screen.findByText('불러오는 중이에요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '내 순위 다시 시도' })).toBeNull();
  });

  it.each([
    ['순위가 null', { rank: null, mmr: 1000, games: 0 }],
    ['내 줄이 null', null],
  ])('%s이면 아직 순위가 없다고 한다', async (_name, me) => {
    serve({ players: playerBody(me) });
    renderRanking(<LobbyMyCard />);

    expect(await screen.findByText('아직 순위가 없어요')).toBeInTheDocument();
  });

  it('판이 없으면 아직 둔 판이 없다고 한다', async () => {
    serve({ recent: recentBody([]) });
    renderRanking(<LobbyMyCard />);

    expect(await screen.findByText('아직 둔 판이 없어요')).toBeInTheDocument();
  });

  it('학교 순위를 못 불러도 닉네임·순위·전적은 보이고 학교 이름만 없다', async () => {
    serve({ schools: failure });
    renderRanking(<LobbyMyCard />, { nickname: '윷꾼검사' });

    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(await screen.findByText('최근 3판 2승 1패')).toBeInTheDocument();
    expect(section()).toHaveTextContent('윷꾼검사');
    expect(section()).not.toHaveTextContent('대학교');
  });

  it('내 학교 기록이 없으면(me 없음) 학교 이름을 생략한다', async () => {
    serve({ schools: schoolBody(null) });
    renderRanking(<LobbyMyCard />);

    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(section()).not.toHaveTextContent('대학교');
  });

  it('어느 상태에도 0위·null·undefined 글자가 없다', async () => {
    serve({ players: playerBody({ rank: null, mmr: 1000, games: 0 }), recent: recentBody([]) });
    renderRanking(<LobbyMyCard />);

    await screen.findByText('아직 둔 판이 없어요');
    await screen.findByText('아직 순위가 없어요');
    expect(section().textContent).not.toMatch(/0위|null|undefined|0승 0패/);
  });

  it('캐시에 옛 값이 있어도 세 요청을 다시 보내고 응답 값으로 바뀐다', async () => {
    const client = createQueryClient();
    client.setQueryData(['ranking', 'players', 1, 'all', 0], {
      items: [],
      page: 0,
      totalPages: 0,
      totalElements: 0,
      me: { rank: 9, mmr: 990, games: 3 },
    });
    client.setQueryData(['my-recent', 1], ['LOSE']);
    client.setQueryData(['ranking', 'schools', 1, 'season'], {
      entries: [],
      me: { ...testSchoolEntry(7, 1), university: testSchoolEntry(7, 1).university },
      start: null,
      end: null,
      minGames: null,
    });
    const get = serve({});
    renderRanking(<LobbyMyCard />, { client });

    expect(screen.getByText('내 순위 9위 · MMR 990')).toBeInTheDocument();
    expect(section()).toHaveTextContent('학교7대학교');
    expect(await screen.findByText('내 순위 5위 · MMR 1032')).toBeInTheDocument();
    expect(await screen.findByText('최근 3판 2승 1패')).toBeInTheDocument();
    await waitFor(() => expect(section()).toHaveTextContent('학교2대학교'));
    const count = (url: string) => get.mock.calls.filter(([u]) => u === url).length;
    expect(count('/api/rankings/users')).toBe(1);
    expect(count('/api/rankings/universities')).toBe(1);
    expect(count('/api/games/me')).toBe(1);
  });

  it('회원이 바뀌면 앞 사람의 값이 보이지 않는다', async () => {
    const client = createQueryClient();
    serve({});
    const first = renderRanking(<LobbyMyCard />, { client, userId: 1, nickname: '첫째' });
    await screen.findByText('내 순위 5위 · MMR 1032');
    first.unmount();

    serve({ players: never, recent: never, schools: never });
    renderRanking(<LobbyMyCard />, { client, userId: 2, nickname: '둘째' });

    expect(section()).toHaveTextContent('둘째');
    expect(section()).not.toHaveTextContent('MMR 1032');
    expect(section()).not.toHaveTextContent('최근 3판');
    await waitFor(() => expect(section()).toHaveTextContent('불러오는 중이에요'));
  });
});
