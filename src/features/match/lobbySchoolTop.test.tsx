import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking, testSchoolEntry } from '@/features/ranking/testing';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { LobbySchoolTop } from './LobbySchoolTop';

afterEach(() => vi.restoreAllMocks());

const body = (ranking: unknown[], me: unknown, minGames = 50) => ({
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames,
  },
  ranking,
  me,
});
const five = [
  testSchoolEntry(1, 1, { winRate: 0.9 }),
  testSchoolEntry(2, 2, { winRate: 0.8 }),
  testSchoolEntry(3, 3, { winRate: 0.7 }),
  testSchoolEntry(4, 4, { winRate: 0.6 }),
  testSchoolEntry(5, 5, { winRate: 0.5 }),
];
const serve = (reply: unknown | (() => unknown)) =>
  vi
    .spyOn(api, 'get')
    .mockImplementation(async () =>
      typeof reply === 'function' ? (reply as () => unknown)() : reply,
    );
const failure = () => {
  throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청이에요.');
};
const top = () => screen.getByRole('region', { name: '이번 시즌 학교 순위' });

describe('LobbySchoolTop', () => {
  it('순위 있는 앞 3곳만 순위·약칭·승률로 보이고 전체 보기 링크가 있다', async () => {
    serve(body(five, testSchoolEntry(1, 1)));
    renderRanking(<LobbySchoolTop />);

    const rows = await within(top()).findAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('1위');
    expect(rows[0]).toHaveTextContent('학교1');
    expect(rows[0]).toHaveTextContent('90.0%');
    expect(rows[2]).toHaveTextContent('3위');
    expect(top()).not.toHaveTextContent('학교4');
    expect(within(top()).getByRole('link', { name: '전체 보기' })).toHaveAttribute(
      'href',
      '/ranking',
    );
    expect(document.querySelector('.ub-skeleton')).toBeNull();
  });

  it('내 학교가 상위 3곳이면 그 줄이 내 학교로 표시되고 요약 줄도 있다', async () => {
    serve(body(five, testSchoolEntry(2, 2, { wins: 40, losses: 10, winRate: 0.8 })));
    renderRanking(<LobbySchoolTop />);

    const rows = await within(top()).findAllByRole('listitem');
    expect(rows[1]).toHaveAttribute('aria-current', 'true');
    expect(rows[1]).toHaveTextContent('내 학교');
    expect(rows[0]).not.toHaveAttribute('aria-current');
    expect(top()).toHaveTextContent('내 학교 · 2위 · 40승 10패 · 80.0%');
  });

  it('내 학교가 3위 밖이면 목록엔 없고 요약 줄에 순위가 보인다', async () => {
    serve(body(five, testSchoolEntry(5, 5, { wins: 25, losses: 25, winRate: 0.5 })));
    renderRanking(<LobbySchoolTop />);

    await within(top()).findAllByRole('listitem');
    expect(within(top()).getAllByRole('listitem')).toHaveLength(3);
    expect(top()).toHaveTextContent('내 학교 · 5위 · 25승 25패 · 50.0%');
  });

  it('순위 없는 학교는 목록에 나오지 않는다', async () => {
    serve(
      body(
        [testSchoolEntry(1, 1), testSchoolEntry(8, null, { games: 3 }), testSchoolEntry(9, null)],
        testSchoolEntry(8, null, { games: 3 }),
      ),
    );
    renderRanking(<LobbySchoolTop />);

    const rows = await within(top()).findAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(top()).toHaveTextContent('내 학교 · 순위 없음 · 순위까지 47판 더');
  });

  it('순위 있는 학교가 하나도 없으면 안내하고 요약 줄은 남긴다', async () => {
    serve(body([testSchoolEntry(8, null, { games: 3 })], testSchoolEntry(8, null, { games: 3 })));
    renderRanking(<LobbySchoolTop />);

    expect(await screen.findByText('아직 순위에 오른 학교가 없어요')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(top()).toHaveTextContent('내 학교 · 순위 없음 · 순위까지 47판 더');
    expect(within(top()).getByRole('link', { name: '전체 보기' })).toBeInTheDocument();
  });

  it('내 학교 기록이 없으면 그렇게 적는다', async () => {
    serve(body([testSchoolEntry(1, 1)], null));
    renderRanking(<LobbySchoolTop />);

    expect(await screen.findByText('내 학교는 아직 이번 시즌 기록이 없어요')).toBeInTheDocument();
  });

  it('불러오는 중이면 그렇게 말한다', () => {
    serve(() => new Promise(() => {}));
    renderRanking(<LobbySchoolTop />);

    expect(top()).toHaveTextContent('불러오는 중이에요');
    expect(screen.getByRole('heading', { name: '이번 시즌 학교 순위' })).toBeInTheDocument();
    expect(top().querySelectorAll('.ub-lobby__top-row')).toHaveLength(3);
    // 조각 원은 실제 교표와 같은 크기 변수를 쓴다.
    expect(top().querySelector('.ub-skeleton--circle')?.getAttribute('style')).toContain(
      'var(--list-badge)',
    );
    expect(within(top()).queryByRole('list')).not.toBeInTheDocument();
  });

  it('실패하면 그 구역에 다시 시도가 있고 누르면 값이 나온다', async () => {
    let broken = true;
    serve(() => (broken ? failure() : body(five, null)));
    renderRanking(<LobbySchoolTop />);

    const retry = await screen.findByRole('button', { name: '학교 순위 다시 시도' });
    expect(top()).toHaveTextContent('불러오지 못했어요');

    broken = false;
    await userEvent.click(retry);

    expect(await within(top()).findAllByRole('listitem')).toHaveLength(3);
  });

  it('실패는 알림으로 읽히고, 다시 시도를 누르면 불러오는 중으로 돌아간다', async () => {
    let attempt = 0;
    serve(() => {
      attempt += 1;
      return attempt === 1 ? failure() : new Promise(() => {});
    });
    renderRanking(<LobbySchoolTop />);

    const retry = await screen.findByRole('button', { name: '학교 순위 다시 시도' });
    expect(within(top()).getByRole('alert')).toHaveTextContent('불러오지 못했어요');

    await userEvent.click(retry);

    // 실패가 풀려 다시 부르는 동안은 불러오는 중으로 돌아가 버튼이 사라진다(눌렀는데 반응이 없어 보이지 않는다).
    expect(await screen.findByText('불러오는 중이에요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '학교 순위 다시 시도' })).toBeNull();
  });

  it('어느 상태에도 0위·null·undefined 글자가 없다', async () => {
    serve(body([testSchoolEntry(8, null, { games: 3 })], testSchoolEntry(8, null, { games: 3 })));
    renderRanking(<LobbySchoolTop />);

    await screen.findByText('아직 순위에 오른 학교가 없어요');
    expect(top().textContent).not.toMatch(/0위|null|undefined/);
  });

  it('캐시에 옛 값이 있어도 다시 부르고 응답 값으로 바뀐다', async () => {
    const client = createQueryClient();
    client.setQueryData(['ranking', 'schools', 1, 'season'], {
      entries: [{ ...testSchoolEntry(7, 1), university: testSchoolEntry(7, 1).university }],
      me: null,
      start: null,
      end: null,
      minGames: 50,
    });
    const get = serve(body(five, null));
    renderRanking(<LobbySchoolTop />, { client });

    expect(top()).toHaveTextContent('학교7');
    await waitFor(() => expect(top()).toHaveTextContent('학교3'));
    expect(get).toHaveBeenCalledTimes(1);
  });
});
