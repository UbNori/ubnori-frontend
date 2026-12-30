import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/shared/api';
import { SchoolRankingTab } from './SchoolRankingTab';
import { renderRanking, testSchoolEntry as entry } from './testing';

afterEach(() => vi.restoreAllMocks());

const first = entry(1, 1, { wins: 40, losses: 12, games: 52, winRate: 0.7692 });
const second = entry(2, 2, { wins: 20, losses: 30, games: 50, winRate: 0.4 });
const third = entry(3, null, { wins: 1, losses: 0, games: 1, winRate: 1 });
const body = (over: Record<string, unknown> = {}) => ({
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames: 50,
  },
  ranking: [first, second, third],
  me: second,
  ...over,
});

function show(response: unknown, period: 'season' | 'week' = 'season') {
  const get = vi.spyOn(api, 'get').mockResolvedValue(response);
  renderRanking(<SchoolRankingTab period={period} />);
  return get;
}

describe('학교 탭 목록', () => {
  it('서버 순서대로 보이고 승패·승률을 적는다', async () => {
    show(body());

    const items = await screen.findAllByRole('listitem');

    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('학교1')).toBeInTheDocument();
    expect(within(items[0]).getByText('40승 12패')).toBeInTheDocument();
    expect(within(items[0]).getByText('76.9%')).toBeInTheDocument();
    expect(within(items[1]).getByText('40.0%')).toBeInTheDocument();
    expect(within(items[2]).getByText('100.0%')).toBeInTheDocument();
  });

  it('순위 자격에 못 미친 학교는 "—"와 "순위 없음"으로 보이고 1위·null이 보이지 않는다', async () => {
    show(body());

    const items = await screen.findAllByRole('listitem');
    const last = items[2];

    expect(within(last).getByText('—')).toBeInTheDocument();
    expect(within(last).getByText('순위 없음 · 49판 더')).toBeInTheDocument();
    expect(last).toHaveTextContent('학교3');
    expect(within(items[0]).getByText('1위')).toBeInTheDocument();
    expect(screen.queryByText(/null|undefined|NaN/)).not.toBeInTheDocument();
    expect(within(last).queryByText(/\d위/)).not.toBeInTheDocument();
  });

  it('판 수 기준을 모르면 "순위 없음"만 적는다', async () => {
    show(body({ period: undefined }));

    const items = await screen.findAllByRole('listitem');

    expect(within(items[2]).getByText('순위 없음')).toBeInTheDocument();
  });

  it('동점 순위는 서버가 준 값 그대로 보인다', async () => {
    show(body({ ranking: [first, entry(2, 2), entry(4, 2), entry(5, 4)], me: null }));

    const items = await screen.findAllByRole('listitem');

    expect(items.map((item) => /(\d)위/.exec(item.textContent ?? '')?.[1])).toEqual([
      '1',
      '2',
      '2',
      '4',
    ]);
  });

  it('내 학교 줄에만 "내 학교"와 aria-current가 있다(학교 번호로 비교)', async () => {
    const lookalike = entry(9, 3, { university: { ...second.university, id: 9 } });
    show(body({ ranking: [first, second, lookalike, third] }));

    const items = await screen.findAllByRole('listitem');

    expect(within(items[1]).getByText('내 학교')).toBeInTheDocument();
    expect(items[1]).toHaveAttribute('aria-current', 'true');
    for (const other of [items[0], items[2], items[3]]) {
      expect(within(other).queryByText('내 학교')).not.toBeInTheDocument();
      expect(other).not.toHaveAttribute('aria-current');
    }
  });
});

describe('학교 탭 요약과 안내', () => {
  it('내 학교의 순위·승패·승률을 맨 위에 보여 준다', async () => {
    show(body());

    expect(await screen.findByText('내 학교 · 2위 · 20승 30패 · 40.0%')).toBeInTheDocument();
  });

  it('내 학교가 순위 밖이면 몇 판 더 필요한지 알려 준다', async () => {
    show(body({ me: third }));

    expect(await screen.findByText('내 학교 · 순위 없음 · 순위까지 49판 더')).toBeInTheDocument();
  });

  it('내 학교 기록이 없으면 기간 이름을 넣어 알려 준다', async () => {
    show(body({ me: null }), 'week');

    expect(await screen.findByText('내 학교는 아직 이번 주 기록이 없어요')).toBeInTheDocument();
  });

  it('승률 순이고 몇 판 이상이어야 순위가 붙는지 안내한다', async () => {
    show(body());

    expect(
      await screen.findByText('승률 순이에요. 50판 이상 반영된 학교만 순위가 붙어요.'),
    ).toBeInTheDocument();
  });

  it('판 수 기준을 모르면 숫자 없는 안내를 쓴다', async () => {
    show(body({ period: undefined }));

    expect(
      await screen.findByText('승률 순이에요. 순위 자격을 채운 학교만 순위가 붙어요.'),
    ).toBeInTheDocument();
  });

  it('기간을 서울 날짜로 보여 준다', async () => {
    show(body());

    expect(await screen.findByText(/이번 시즌 · 10월 1일 ~ 12월 31일/)).toBeInTheDocument();
  });
});

describe('학교 탭 기간 전환', () => {
  it('새 기간 응답이 오는 동안 이전 기간의 날짜를 새 기간 이름 옆에 붙이지 않는다', async () => {
    let resolveWeek: (value: unknown) => void = () => {};
    vi.spyOn(api, 'get').mockImplementation(async (_url, options) =>
      (options as { query: { period: string } }).query.period === 'season'
        ? body()
        : new Promise((resolve) => {
            resolveWeek = resolve;
          }),
    );
    const view = renderRanking(<SchoolRankingTab period="season" />);
    await screen.findByText(/이번 시즌 · 10월 1일 ~ 12월 31일/);

    view.rerender(<SchoolRankingTab period="week" />);

    await waitFor(() => expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true'));
    expect(screen.queryByText(/10월 1일/)).not.toBeInTheDocument();
    resolveWeek(
      body({
        period: {
          kind: 'WEEK',
          start: '2026-12-06T15:00:00Z',
          end: '2026-12-13T15:00:00Z',
          minGames: 20,
        },
      }),
    );
    expect(await screen.findByText('이번 주 · 12월 7일 ~ 12월 13일')).toBeInTheDocument();
  });
});

describe('학교 탭 상태', () => {
  it('불러오는 동안 줄 5개의 스켈레톤을 보인다', async () => {
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}));
    renderRanking(<SchoolRankingTab period="season" />);

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('불러오는 중');
    expect(status.querySelectorAll('.ub-ranking__row')).toHaveLength(5);
    // 조각 원은 실제 교표와 같은 크기 변수를 쓴다.
    expect(status.querySelector('.ub-skeleton--circle')?.getAttribute('style')).toContain(
      'var(--list-badge)',
    );
    expect(status.querySelector('.ub-spinner')).toBeNull();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    // 제목 아래의 기간 줄과 안내 줄 자리도 있어, 값이 와도 목록이 크게 밀리지 않는다.
    expect(status.querySelectorAll('.ub-ranking__period, .ub-ranking__hint')).toHaveLength(2);
  });

  it('기록이 한 판도 없으면 비었다고 알린다', async () => {
    show(body({ ranking: [], me: null }));

    expect(await screen.findByText('아직 이번 시즌 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('실패하면 알림과 다시 시도 버튼을 보이고, 누르면 다시 부른다', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockRejectedValueOnce(new ApiError(400, 'INVALID_INPUT', '잘못된 요청이에요.'))
      .mockResolvedValueOnce(body());
    renderRanking(<SchoolRankingTab period="season" />);

    expect(await screen.findByRole('alert')).toHaveTextContent('잘못된 요청이에요.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(3));
    expect(document.querySelector('.ub-skeleton')).toBeNull();
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('모양이 이상한 응답은 오류 화면이 된다', async () => {
    show([]);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
