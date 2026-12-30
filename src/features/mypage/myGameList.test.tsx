import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useSearchParams } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking } from '@/features/ranking/testing';
import { api, ApiError } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { MyGameList } from './MyGameList';
import { parsePage } from './myPageView';

const item = (gameId: string, over: Record<string, unknown> = {}) => ({
  gameId,
  mode: 'QUICK',
  result: 'WIN',
  endReason: 'COMPLETED',
  mmrDelta: 16,
  opponent: { nickname: `상대${gameId}`, university: { shortName: '가야대' } },
  endedAt: '2026-06-15T12:00:00Z',
  ...over,
});
const body = (items: unknown[], page = 0, totalElements = items.length, totalPages = 1) => ({
  items,
  page,
  size: 10,
  totalElements,
  totalPages,
});

function AtAddress() {
  const [search] = useSearchParams();
  return <MyGameList page={parsePage(search)} />;
}
const view = (route = '/me') => renderRanking(<AtAddress />, { route });
const rows = () => within(screen.getByRole('list')).getAllByRole('listitem');
const pager = () => screen.queryByRole('navigation', { name: '쪽 이동' });
const title = () => screen.getByRole('heading', { level: 2, name: '지난 판' });

/** 25판, 3쪽. 요청한 쪽의 한 줄을 돌려준다. */
const threePages = () =>
  vi.spyOn(api, 'get').mockImplementation(async (_path, options) => {
    const page = Number(options?.query?.page);
    return body([item(`p${page + 1}`)], page, 25, 3);
  });

afterEach(() => vi.restoreAllMocks());

describe('MyGameList', () => {
  it('불러오는 동안 제목은 두고 줄 3개의 스켈레톤을 보인다', async () => {
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}));
    view();

    const status = await screen.findByRole('status');
    expect(title()).toBeInTheDocument();
    expect(status).toHaveTextContent('불러오는 중');
    expect(status.querySelectorAll('.ub-me__row')).toHaveLength(3);
    // 실제 줄에는 누르는 크기의 신고 버튼이 있다.
    expect(status.querySelectorAll('.ub-me__report-slot')).toHaveLength(3);
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('승패·상대·종류·기권 이유·점수 변동·날짜를 한 줄에 보인다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      body([
        item('a'),
        item('b', {
          mode: 'FRIENDLY',
          result: 'LOSE',
          endReason: 'ABSENT_FORFEIT',
          mmrDelta: null,
          opponent: { nickname: null, university: null },
          endedAt: null,
        }),
      ]),
    );
    view();

    await screen.findByRole('list');
    const [win, lose] = rows();
    for (const word of ['승', '상대a', '가야대', '빠른 대전', '+16', '6월 15일']) {
      expect(win).toHaveTextContent(word);
    }
    expect(win).not.toHaveTextContent(/기권|완주/);
    for (const word of ['패', '알 수 없는 상대', '친선전', '연결 끊김 기권']) {
      expect(lose).toHaveTextContent(word);
    }
    expect(lose).not.toHaveTextContent(/null|undefined|\+|±|월/);
    expect(pager()).toBeNull();
  });

  it('둔 판이 없으면 안내만 보인다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body([], 0, 0, 0));
    view();

    expect(await screen.findByText('아직 둔 판이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
    expect(pager()).toBeNull();
  });

  it('주소의 쪽을 불러오고 이전·다음 링크를 준다', async () => {
    const get = threePages();
    view('/me?page=2');

    expect(await screen.findByText('2 / 3 쪽')).toBeInTheDocument();
    expect(get.mock.calls[0][1]).toMatchObject({ query: { page: 1 } });
    expect(screen.getByRole('link', { name: '이전' })).toHaveAttribute('href', '/me');
    expect(screen.getByRole('link', { name: '다음' })).toHaveAttribute('href', '/me?page=3');
  });

  it('쪽을 넘기는 동안에는 이전 목록을 보이고 스켈레톤을 띄우지 않는다', async () => {
    vi.spyOn(api, 'get')
      .mockResolvedValueOnce(body([item('a')], 0, 25, 3))
      .mockReturnValue(new Promise(() => {}));
    view();
    await screen.findByText('1 / 3 쪽');
    expect(document.querySelector('.ub-skeleton')).toBeNull();

    fireEvent.click(screen.getByRole('link', { name: '다음' }));

    await waitFor(() => expect(screen.getByRole('list')).toHaveAttribute('aria-busy', 'true'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('첫 쪽에는 이전이, 마지막 쪽에는 다음이 없다', async () => {
    threePages();
    const first = view();
    await screen.findByText('1 / 3 쪽');
    expect(screen.queryByRole('link', { name: '이전' })).toBeNull();
    first.unmount();

    view('/me?page=3');
    await screen.findByText('3 / 3 쪽');
    expect(screen.queryByRole('link', { name: '다음' })).toBeNull();
  });

  it('없는 쪽이면 안내와 첫 쪽 링크를 보인다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body([], 8, 5, 1));
    view('/me?page=9');

    expect(await screen.findByText('이 쪽에는 기록이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '첫 쪽으로' })).toHaveAttribute('href', '/me');
    expect(screen.queryByText('아직 둔 판이 없어요')).toBeNull();
  });

  it('불러오지 못하면 알리고, 다시 시도하면 목록이 나온다', async () => {
    let fail = true;
    vi.spyOn(api, 'get').mockImplementation(async () => {
      if (fail) throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청');
      return body([item('a')]);
    });
    view();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('list')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('쪽을 옮기면 제목으로 초점을 옮기고, 처음 그릴 때는 옮기지 않는다', async () => {
    threePages();
    view();
    await screen.findByText('1 / 3 쪽');
    expect(title()).not.toHaveFocus();

    fireEvent.click(screen.getByRole('link', { name: '다음' }));

    await screen.findByText('2 / 3 쪽');
    expect(title()).toHaveFocus();
  });
});

describe('MyGameList: 상대 신고', () => {
  const reportView = () =>
    renderRanking(
      <ToastProvider>
        <AtAddress />
      </ToastProvider>,
      { route: '/me' },
    );

  it('줄마다 신고 버튼이 있고 그 판을 신고한다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(body([item('a'), item('b', { endedAt: null })]));
    const post = vi.spyOn(api, 'post').mockResolvedValue({ id: 1 });
    reportView();
    await screen.findByRole('list');

    expect(screen.getByRole('button', { name: '신고: 상대b' })).toHaveTextContent('신고');
    fireEvent.click(screen.getByRole('button', { name: '신고: 상대a 6월 15일' }));
    fireEvent.click(screen.getByRole('radio', { name: '비매너' }));
    fireEvent.click(screen.getByRole('button', { name: '신고하기' }));

    expect(await screen.findByText('신고를 접수했어요.')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/api/reports', { gameId: 'a', reason: 'BAD_MANNERS' });
  });

  it('상대를 모르면 알 수 없는 상대로 신고한다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(
      body([item('a', { opponent: { nickname: null, university: null }, endedAt: null })]),
    );
    reportView();
    await screen.findByRole('list');

    fireEvent.click(screen.getByRole('button', { name: '신고: 알 수 없는 상대' }));

    const dialog = screen.getByRole('dialog', { name: '알 수 없는 상대 님을 신고할까요?' });
    expect(dialog).not.toHaveTextContent(/null|undefined/);
  });
});
