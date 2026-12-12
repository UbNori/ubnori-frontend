import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import type { Paged } from '../verifications/api';
import type { ReportDetail, ReportSummary } from './api';

const admin = { auth: member('ACTIVE'), role: 'ADMIN' as const };
const user = userEvent.setup();

afterEach(() => vi.restoreAllMocks());

const summary = (over: Partial<ReportSummary> = {}): ReportSummary => ({
  id: 3,
  reason: 'BAD_MANNERS',
  status: 'OPEN',
  action: null,
  reporterNickname: '윷꾼',
  target: { userId: 10, nickname: '이모b', accountStatus: 'ACTIVE' },
  createdAt: '2026-06-15T03:00:00Z',
  ...over,
});

const page = (
  items: ReportSummary[],
  over: Partial<Paged<ReportSummary>> = {},
): Paged<ReportSummary> => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: items.length > 0 ? 1 : 0,
  ...over,
});

interface Server {
  list?: (query: Record<string, unknown>) => unknown;
  detail?: (id: number) => ReportDetail | ApiError;
}

/** 신고 API를 흉내 낸다. 그 밖의 요청(2단계 인증 확인 등)은 빈 목록으로 답한다. */
function mockServer(server: Server = {}) {
  return vi.spyOn(api, 'get').mockImplementation(async (path, options) => {
    const detail = /^\/api\/admin\/reports\/(\d+)$/.exec(path);
    let result: unknown = [];
    if (detail) {
      result = server.detail?.(Number(detail[1]));
    } else if (path === '/api/admin/reports') {
      result = await (server.list ?? (() => page([summary()])))(options?.query ?? {});
    }
    if (result instanceof ApiError) throw result;
    return result;
  });
}

const listQueries = (get: ReturnType<typeof mockServer>) =>
  get.mock.calls.filter(([path]) => path === '/api/admin/reports').map(([, o]) => o?.query);
const rows = async () => within(await screen.findByRole('list')).getAllByRole('listitem');

describe('신고 목록', () => {
  it('대기 신고를 줄로 보이고 상세로 간다', async () => {
    const get = mockServer();
    renderRoutes('/admin/reports', admin);

    const [row] = await rows();

    for (const word of ['이모b', '비매너', '신고자 윷꾼', '2026']) {
      expect(row).toHaveTextContent(word);
    }
    expect(row).not.toHaveTextContent(/정지|닉네임 변경/);
    expect(within(row!).getByRole('link')).toHaveAttribute('href', '/admin/reports/3');
    expect(screen.getByText('대기 1건 · 오래된 신고부터')).toBeInTheDocument();
    expect(listQueries(get)).toContainEqual({ status: 'OPEN', page: 0, size: 20 });
  });

  it('상태와 쪽은 주소를 따르고, 조치와 정지 중을 보인다', async () => {
    const get = mockServer({
      list: () =>
        page(
          [
            summary({
              status: 'RESOLVED',
              action: 'SUSPEND',
              target: { userId: 10, nickname: '이모b', accountStatus: 'SUSPENDED' },
            }),
          ],
          { page: 1, totalElements: 21, totalPages: 2 },
        ),
    });
    renderRoutes('/admin/reports?status=RESOLVED&page=2', admin);

    const [row] = await rows();

    expect(within(row!).getByText('정지')).toBeInTheDocument();
    expect(within(row!).getByText('정지 중')).toBeInTheDocument();
    expect(screen.getByText('2 / 2쪽')).toBeInTheDocument();
    expect(listQueries(get)).toContainEqual({ status: 'RESOLVED', page: 1, size: 20 });
  });

  it('탭을 바꾸면 앞 상태의 목록을 남기지 않는다', async () => {
    mockServer({
      list: (query) => (query.status === 'OPEN' ? page([summary()]) : new Promise(() => {})),
    });
    renderRoutes('/admin/reports', admin);
    await screen.findByText('이모b');

    await user.click(screen.getByRole('button', { name: '조치' }));

    await waitFor(() => expect(screen.queryByText('이모b')).toBeNull());
  });

  it('모르는 사유·조치는 알 수 없음으로 보인다', async () => {
    mockServer({
      list: () =>
        page([
          summary({ reason: 'NEW_REASON' as never, status: 'RESOLVED', action: 'WARN' as never }),
        ]),
    });
    renderRoutes('/admin/reports?status=RESOLVED', admin);

    const [row] = await rows();

    expect(within(row!).getAllByText('알 수 없음')).toHaveLength(2);
  });

  it('신고가 없으면 상태에 맞게 알린다', async () => {
    mockServer({ list: () => page([]) });
    renderRoutes('/admin/reports', admin);

    expect(await screen.findByText('대기 중인 신고가 없어요.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '기각' }));
    expect(await screen.findByText('기각한 신고가 없어요.')).toBeInTheDocument();
  });

  it('불러오지 못하면 알리고 다시 시도한다', async () => {
    let fail = true;
    mockServer({
      list: () => (fail ? new ApiError(400, 'INVALID_INPUT', '잘못된 요청') : page([summary()])),
    });
    renderRoutes('/admin/reports', admin);

    expect(await screen.findByRole('alert')).toHaveTextContent('잘못된 요청');
    fail = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('이모b')).toBeInTheDocument();
  });

  it('머리에서 학적 심사와 신고를 오간다', async () => {
    mockServer();
    renderRoutes('/admin/reports', admin);
    await screen.findByText('이모b');

    const menu = screen.getByRole('navigation', { name: '관리자 메뉴' });

    expect(within(menu).getByRole('link', { name: '신고' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const verifications = within(menu).getByRole('link', { name: '학적 심사' });
    expect(verifications).toHaveAttribute('href', '/admin/verifications');
    expect(verifications).not.toHaveAttribute('aria-current');
  });
});
