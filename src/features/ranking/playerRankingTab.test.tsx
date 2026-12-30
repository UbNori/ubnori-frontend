import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { PlayerRankingTab } from './PlayerRankingTab';
import { renderRanking, testSchool } from './testing';

afterEach(() => vi.restoreAllMocks());

const player = (rank: number, nickname: string, over: Record<string, unknown> = {}) => ({
  rank,
  nickname,
  university: testSchool(1),
  mmr: 1100 - rank * 10,
  games: 9,
  ...over,
});
const body = (over: Record<string, unknown> = {}, list: Record<string, unknown> = {}) => ({
  ranking: {
    items: [player(1, '윷꾼2'), player(2, '윷꾼'), player(3, '무소속', { university: null })],
    page: 0,
    size: 20,
    totalElements: 3,
    totalPages: 1,
    ...list,
  },
  me: { rank: 2, mmr: 1080, games: 9 },
  ...over,
});

function show(response: unknown, props: { scope?: 'all' | 'school'; page?: number } = {}) {
  const get = vi.spyOn(api, 'get').mockResolvedValue(response);
  const view = renderRanking(
    <PlayerRankingTab scope={props.scope ?? 'all'} page={props.page ?? 1} />,
  );
  return { get, ...view };
}

describe('개인·교내 탭 요청', () => {
  it('범위와 쪽(0부터)·크기를 보낸다', async () => {
    const { get } = show(body(), { scope: 'school', page: 3 });

    await screen.findAllByRole('listitem');

    expect(get).toHaveBeenCalledWith('/api/rankings/users', {
      signal: expect.anything(),
      query: { scope: 'school', page: 2, size: 20 },
    });
  });

  it('첫 쪽은 0으로 보낸다', async () => {
    const { get } = show(body());

    await screen.findAllByRole('listitem');

    expect(get).toHaveBeenCalledWith(
      '/api/rankings/users',
      expect.objectContaining({ query: { scope: 'all', page: 0, size: 20 } }),
    );
  });
});

describe('개인·교내 탭 목록', () => {
  it('순위·닉네임·MMR·판 수를 서버 순서대로 적고 현재 기준을 안내한다', async () => {
    show(body());

    const items = await screen.findAllByRole('listitem');

    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('1위')).toBeInTheDocument();
    expect(within(items[0]).getByText('윷꾼2')).toBeInTheDocument();
    expect(within(items[0]).getByText('MMR 1090')).toBeInTheDocument();
    expect(within(items[0]).getByText('9판')).toBeInTheDocument();
    expect(screen.getByText('현재 MMR 순이에요')).toBeInTheDocument();
  });

  it('학교가 없는 사람도 깨지지 않고 닉네임만 보인다', async () => {
    show(body());

    const items = await screen.findAllByRole('listitem');

    expect(within(items[2]).getByText('무소속')).toBeInTheDocument();
    expect(within(items[2]).queryByText('학교1')).not.toBeInTheDocument();
    expect(within(items[0]).getByText('학교1')).toBeInTheDocument();
  });

  it('내 닉네임과 같은 줄에만 "나"와 aria-current가 있다(비슷한 닉네임은 아니다)', async () => {
    show(body());

    const items = await screen.findAllByRole('listitem');

    expect(within(items[1]).getByText('나')).toBeInTheDocument();
    expect(items[1]).toHaveAttribute('aria-current', 'true');
    for (const other of [items[0], items[2]]) {
      expect(within(other).queryByText('나')).not.toBeInTheDocument();
      expect(other).not.toHaveAttribute('aria-current');
    }
  });
});

describe('개인·교내 탭 요약', () => {
  it('내 순위·MMR·반영 판 수', async () => {
    show(body({ me: { rank: 12, mmr: 1087, games: 6 } }));

    expect(await screen.findByText('내 순위 12위 · MMR 1087 · 반영 6판')).toBeInTheDocument();
  });

  it('아직 순위가 없으면 어떻게 오르는지 알려 준다', async () => {
    show(body({ me: { rank: null, mmr: 1000, games: 0 } }));

    expect(
      await screen.findByText('아직 순위가 없어요. 빠른 대전을 한 판 끝내면 올라요'),
    ).toBeInTheDocument();
  });

  it('교내 탭에서 내 정보가 없으면 학교 정보가 없다고 알린다', async () => {
    show(body({ me: null }), { scope: 'school' });

    expect(await screen.findByText('학교 정보가 없어요')).toBeInTheDocument();
  });

  it('교내 탭이면 제목이 다르다', async () => {
    show(body(), { scope: 'school' });

    expect(await screen.findByRole('heading', { name: '교내 랭킹' })).toBeInTheDocument();
  });
});

describe('개인·교내 탭 쪽 넘김', () => {
  const middle = () => body({}, { page: 1, totalPages: 3, totalElements: 45 });

  it('이전·다음 링크와 "N / 전체 쪽"', async () => {
    show(middle(), { page: 2 });

    expect(await screen.findByText('2 / 3 쪽')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '이전' })).toHaveAttribute(
      'href',
      '/ranking?tab=players',
    );
    expect(screen.getByRole('link', { name: '다음' })).toHaveAttribute(
      'href',
      '/ranking?tab=players&page=3',
    );
  });

  it('교내 탭의 링크는 tab=mates', async () => {
    show(middle(), { page: 2, scope: 'school' });

    expect(await screen.findByRole('link', { name: '다음' })).toHaveAttribute(
      'href',
      '/ranking?tab=mates&page=3',
    );
  });

  it('첫 쪽에는 이전이, 마지막 쪽에는 다음이 없다', async () => {
    const first = show(body({}, { totalPages: 3, totalElements: 45 }), { page: 1 });
    await screen.findByText('1 / 3 쪽');
    expect(screen.queryByRole('link', { name: '이전' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '다음' })).toBeInTheDocument();
    first.unmount();

    show(body({}, { page: 2, totalPages: 3, totalElements: 45 }), { page: 3 });
    await screen.findByText('3 / 3 쪽');
    expect(screen.queryByRole('link', { name: '다음' })).not.toBeInTheDocument();
  });

  it('범위를 넘은 쪽은 빈 화면이 아니라 안내와 첫 쪽 링크를 보인다', async () => {
    show(body({}, { items: [], page: 998, totalPages: 3, totalElements: 45 }), { page: 999 });

    expect(await screen.findByText('이 쪽에는 아무도 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '첫 쪽으로' })).toHaveAttribute(
      'href',
      '/ranking?tab=players',
    );
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    // "999 / 2 쪽"이나 의미 없는 이전 링크를 보이지 않는다.
    expect(screen.queryByRole('navigation', { name: '쪽 이동' })).not.toBeInTheDocument();
  });

  it('아무도 없으면 비었다고 알린다', async () => {
    show(body({}, { items: [], totalPages: 0, totalElements: 0 }));

    expect(await screen.findByText('아직 순위에 오른 사람이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '첫 쪽으로' })).not.toBeInTheDocument();
  });

  it('쪽을 넘기는 동안 이전 목록을 그대로 두고 새 응답이 오면 바꾼다', async () => {
    let resolveSecond: (value: unknown) => void = () => {};
    vi.spyOn(api, 'get').mockImplementation(async (_url, options) => {
      const page = (options as { query: { page: number } }).query.page;
      return page === 0
        ? body({}, { totalPages: 2, totalElements: 4 })
        : new Promise((resolve) => {
            resolveSecond = resolve;
          });
    });
    const view = renderRanking(<PlayerRankingTab scope="all" page={1} />);
    await screen.findByText('윷꾼2');

    view.rerender(<PlayerRankingTab scope="all" page={2} />);

    await waitFor(() => expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true'));
    expect(screen.getByText('윷꾼2')).toBeInTheDocument();
    // 쪽 번호·이동 링크는 보이는 데이터(1쪽)를 따른다. 새 쪽 번호와 이전 데이터를 섞지 않는다.
    expect(screen.getByText('1 / 2 쪽')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '다음' })).toHaveAttribute(
      'href',
      '/ranking?tab=players&page=2',
    );
    await act(async () => {
      resolveSecond(
        body({}, { items: [player(21, '새얼굴')], page: 1, totalPages: 2, totalElements: 4 }),
      );
    });
    expect(await screen.findByText('새얼굴')).toBeInTheDocument();
    expect(screen.queryByText('윷꾼2')).not.toBeInTheDocument();
    expect(screen.getByRole('list')).not.toHaveAttribute('aria-busy');
  });

  it('쪽이 바뀌면 목록 제목으로 포커스가 가고, 처음 그릴 때는 가지 않는다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body({}, { totalPages: 2, totalElements: 4 }));
    const view = renderRanking(<PlayerRankingTab scope="all" page={1} />);
    const heading = await screen.findByRole('heading', { name: '개인 랭킹' });
    expect(heading).not.toHaveFocus();

    view.rerender(<PlayerRankingTab scope="all" page={2} />);

    await waitFor(() => expect(screen.getByRole('heading', { name: '개인 랭킹' })).toHaveFocus());
  });
});

describe('개인·교내 탭 포커스', () => {
  it('캐시된 목록으로 다시 들어와도 처음 그릴 때는 포커스를 가져가지 않는다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body());
    const client = createQueryClient();
    const first = renderRanking(<PlayerRankingTab scope="all" page={1} />, { client });
    await screen.findByRole('heading', { name: '개인 랭킹' });
    first.unmount();

    renderRanking(<PlayerRankingTab scope="all" page={1} />, { client });

    // 캐시에 있으니 첫 렌더부터 제목이 있다.
    expect(screen.getByRole('heading', { name: '개인 랭킹' })).not.toHaveFocus();
  });
});

describe('개인·교내 탭 포커스 보류', () => {
  it('오류 상태에서 쪽이 바뀌면 제목이 생긴 뒤에 포커스를 옮긴다', async () => {
    vi.spyOn(api, 'get')
      .mockRejectedValueOnce(new ApiError(400, 'INVALID_INPUT', '안 돼요.'))
      .mockResolvedValue(body({}, { totalPages: 3, totalElements: 45 }));
    const view = renderRanking(<PlayerRankingTab scope="all" page={1} />);
    await screen.findByRole('alert');

    view.rerender(<PlayerRankingTab scope="all" page={2} />);

    await waitFor(() => expect(screen.getByRole('heading', { name: '개인 랭킹' })).toHaveFocus());
  });
});

describe('개인·교내 탭 상태', () => {
  it('쪽을 넘기는 동안에는 이전 목록을 보이고 스켈레톤을 띄우지 않는다', async () => {
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce(body())
      .mockReturnValue(new Promise(() => {}));
    const view = renderRanking(<PlayerRankingTab scope="all" page={1} />);
    await screen.findByRole('list');

    view.rerender(<PlayerRankingTab scope="all" page={2} />);

    await waitFor(() => expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('불러오는 동안 줄 5개의 스켈레톤을 보인다', async () => {
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}));
    renderRanking(<PlayerRankingTab scope="all" page={1} />);

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('불러오는 중');
    expect(status.querySelectorAll('.ub-ranking__row')).toHaveLength(5);
    expect(status.querySelector('.ub-spinner')).toBeNull();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(status.querySelectorAll('.ub-ranking__period, .ub-ranking__hint')).toHaveLength(1);
  });

  it('실패하면 알림과 다시 시도', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockRejectedValueOnce(new ApiError(400, 'INVALID_INPUT', 'page가 너무 큽니다.'))
      .mockResolvedValueOnce(body());
    renderRanking(<PlayerRankingTab scope="all" page={1} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('page가 너무 큽니다.');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(3));
    expect(document.querySelector('.ub-skeleton')).toBeNull();
    expect(get).toHaveBeenCalledTimes(2);
  });
});
