import { act, screen, waitFor, within } from '@testing-library/react';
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

const detail = (over: Partial<ReportDetail> = {}): ReportDetail => ({
  ...summary(),
  memo: '욕설을 했어요',
  targetSchool: '가야대학교',
  targetReportCount: 2,
  game: {
    gameId: 'g1',
    mode: 'QUICK',
    endReason: 'COMPLETED',
    startedAt: '2026-06-15T02:55:00Z',
    endedAt: '2026-06-15T03:00:00Z',
  },
  handledByNickname: null,
  handledAt: null,
  ...over,
});
const suspended = { userId: 10, nickname: '이모b', accountStatus: 'SUSPENDED' as const };
const resolved = (over: Partial<ReportDetail> = {}) =>
  detail({
    status: 'RESOLVED',
    action: 'SUSPEND',
    handledByNickname: '관리자a',
    handledAt: '2026-06-16T03:00:00Z',
    target: suspended,
    ...over,
  });

/** 상세 화면의 `이름: 값` 한 줄. */
const field = (name: string) => screen.getByText(name, { selector: 'dt' }).parentElement!;
const button = (name: string) => screen.getByRole('button', { name });
const queryButton = (name: string) => screen.queryByRole('button', { name });
const inDialog = (name: string) => within(screen.getByRole('dialog')).getByRole('button', { name });
const detailCalls = (get: ReturnType<typeof mockServer>) =>
  get.mock.calls.filter(([path]) => path === '/api/admin/reports/3').length;
const open = async (server: Server = { detail: () => detail() }) => {
  const get = mockServer(server);
  const router = renderRoutes('/admin/reports/3', admin);
  await screen.findByRole('heading', { name: '신고 #3' });
  return { get, router };
};

describe('신고 상세', () => {
  it('신고·대상·판을 보인다', async () => {
    await open();

    await screen.findByText('욕설을 했어요');

    expect(field('상태')).toHaveTextContent('대기');
    expect(field('사유')).toHaveTextContent('비매너');
    expect(field('신고자')).toHaveTextContent('윷꾼');
    expect(field('대상')).toHaveTextContent('이모b');
    expect(field('학교')).toHaveTextContent('가야대학교');
    expect(field('계정 상태')).toHaveTextContent('활성');
    expect(field('받은 신고')).toHaveTextContent('2건');
    expect(field('판')).toHaveTextContent(/빠른 대전 · 졸업 완주 · 2026.* ~ 2026/);
    expect(queryButton('정지 해제')).toBeNull();
  });

  it('설명·학교·판이 없어도 null이 보이지 않는다', async () => {
    await open({ detail: () => detail({ memo: null, targetSchool: null, game: null }) });

    await screen.findByText('판 기록이 없어요');

    expect(field('학교')).toHaveTextContent('없음');
    expect(screen.queryByText('설명', { selector: 'dt' })).toBeNull();
    expect(screen.getByRole('main')).not.toHaveTextContent(/null|undefined/);
  });

  it.each([
    ['정지', '정지할까요?', '정지하기', 'SUSPEND', '정지 · 관리자a'],
    ['닉네임 변경', '닉네임을 바꿀까요?', '바꾸기', 'RESET_NICKNAME', '닉네임 변경 · 관리자a'],
    ['기각', '기각할까요?', '기각하기', 'DISMISS', '기각 · 관리자a'],
  ])('%s: 확인한 뒤에만 보낸다', async (name, title, confirm, action, handled) => {
    const post = vi.spyOn(api, 'post').mockResolvedValue(
      resolved({
        status: action === 'DISMISS' ? 'DISMISSED' : 'RESOLVED',
        action: action === 'DISMISS' ? null : (action as 'SUSPEND'),
      }),
    );
    await open();
    await screen.findByText('욕설을 했어요');

    await user.click(button(name));
    expect(screen.getByRole('dialog', { name: title })).toHaveTextContent('이모b');
    await user.click(inDialog('취소'));
    expect(post).not.toHaveBeenCalled();

    await user.click(button(name));
    await user.click(inDialog(confirm));

    expect(post).toHaveBeenCalledWith('/api/admin/reports/3/resolve', { action });
    expect(await screen.findByRole('note')).toHaveTextContent(handled);
    expect(screen.queryByRole('dialog')).toBeNull();
    for (const gone of ['정지', '닉네임 변경', '기각']) {
      expect(queryButton(gone)).toBeNull();
    }
  });

  it('이미 정지된 대상의 정지 창은 신고만 끝난다고 알린다', async () => {
    await open({ detail: () => detail({ target: suspended }) });
    await screen.findByText('욕설을 했어요');

    await user.click(button('정지'));

    expect(screen.getByRole('dialog')).toHaveTextContent('이미 정지 상태');
  });

  it('처리한 신고는 조치·관리자·때를 보이고, 정지된 대상은 해제할 수 있다', async () => {
    let current = resolved();
    const post = vi.spyOn(api, 'post').mockImplementation(async () => {
      current = resolved({ target: { ...suspended, accountStatus: 'ACTIVE' } });
      return current.target;
    });
    await open({ detail: () => current });

    expect(await screen.findByRole('note')).toHaveTextContent(/정지 · 관리자a · 2026/);
    expect(queryButton('기각')).toBeNull();
    await user.click(button('정지 해제'));
    await user.click(inDialog('해제하기'));

    expect(post).toHaveBeenCalledWith('/api/admin/users/10/unsuspend');
    await waitFor(() => expect(queryButton('정지 해제')).toBeNull());
    expect(field('계정 상태')).toHaveTextContent('활성');
  });

  it.each([
    ['정지', '정지하기', 'REPORT_ALREADY_HANDLED', '이미 처리한 신고입니다.', detail()],
    ['정지 해제', '해제하기', 'USER_NOT_SUSPENDED', '정지된 회원이 아닙니다.', resolved()],
  ])(
    '%s: 다른 관리자가 먼저 했으면 알리고 새로 받는다',
    async (name, confirm, code, message, shown) => {
      vi.spyOn(api, 'post').mockRejectedValue(new ApiError(409, code, message));
      const { get } = await open({ detail: () => shown });
      await screen.findByText('욕설을 했어요');
      const before = detailCalls(get);

      await user.click(button(name));
      await user.click(inDialog(confirm));

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
      await waitFor(() => expect(detailCalls(get)).toBe(before + 1));
    },
  );

  it('관리자 대상 거절은 창에 보인다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(409, 'CANNOT_SANCTION_ADMIN', '관리자는 제재할 수 없습니다.'),
    );
    await open();
    await screen.findByText('욕설을 했어요');

    await user.click(button('정지'));
    await user.click(inDialog('정지하기'));

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
      '관리자는 제재할 수 없습니다.',
    );
  });

  it('없는 번호는 찾을 수 없다고 알린다', async () => {
    mockServer({ detail: () => new ApiError(404, 'REPORT_NOT_FOUND', '신고를 찾을 수 없습니다.') });
    renderRoutes('/admin/reports/3', admin);

    expect(
      await screen.findByRole('heading', { name: '신고를 찾을 수 없어요' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '목록으로' })).toHaveAttribute(
      'href',
      '/admin/reports',
    );
  });

  it('숫자가 아닌 주소는 서버에 묻지 않는다', async () => {
    const get = mockServer();
    renderRoutes('/admin/reports/abc', admin);

    expect(
      await screen.findByRole('heading', { name: '신고를 찾을 수 없어요' }),
    ).toBeInTheDocument();
    expect(get.mock.calls.filter(([path]) => path.startsWith('/api/admin/reports'))).toHaveLength(
      0,
    );
  });

  it('불러오지 못하면 알리고 다시 시도한다', async () => {
    let fail = true;
    mockServer({
      detail: () => (fail ? new ApiError(400, 'INVALID_INPUT', '잘못된 요청') : detail()),
    });
    renderRoutes('/admin/reports/3', admin);

    expect(await screen.findByRole('alert')).toHaveTextContent('잘못된 요청');
    fail = false;
    await user.click(button('다시 시도'));

    expect(await screen.findByText('욕설을 했어요')).toBeInTheDocument();
  });

  it('다른 신고로 옮기면 열어 둔 확인 창이 닫힌다', async () => {
    mockServer({ detail: (id) => detail({ id, memo: `설명${id}` }) });
    const router = renderRoutes('/admin/reports/4', admin);
    await screen.findByText('설명4');
    await act(() => router.navigate('/admin/reports/3'));
    await screen.findByText('설명3');
    await user.click(button('정지'));

    // 이미 받아 둔 신고라 로딩 화면 없이 바로 바뀐다.
    await act(() => router.navigate('/admin/reports/4'));

    expect(screen.getByText('설명4')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('탈퇴한 대상의 신고', () => {
  const detail = (accountStatus: 'ACTIVE' | 'WITHDRAWN'): ReportDetail => ({
    ...summary({ target: { userId: 10, nickname: '이모b', accountStatus } }),
    memo: null,
    targetSchool: null,
    targetReportCount: 1,
    game: null,
    handledByNickname: null,
    handledAt: null,
  });

  it('탈퇴로 보이고 기각만 할 수 있다', async () => {
    mockServer({ detail: () => detail('WITHDRAWN') });
    renderRoutes('/admin/reports/3', admin);

    expect(await screen.findByRole('button', { name: '기각' })).toBeInTheDocument();
    expect(screen.getByText('계정 상태').nextElementSibling).toHaveTextContent('탈퇴');
    expect(
      screen.queryByRole('button', { name: /^(정지|닉네임 변경|정지 해제)$/ }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('탈퇴한 회원이라 기각만 할 수 있어요.')).toBeInTheDocument();
  });

  it('조치하는 사이 대상이 탈퇴하면 창을 닫고 서버 문구를 알린 뒤 다시 불러온다', async () => {
    const message = '탈퇴한 회원은 제재할 수 없습니다. 신고는 기각으로 닫아 주세요.';
    let status: 'ACTIVE' | 'WITHDRAWN' = 'ACTIVE';
    mockServer({ detail: () => detail(status) });
    vi.spyOn(api, 'post').mockImplementation(async () => {
      status = 'WITHDRAWN';
      throw new ApiError(409, 'TARGET_WITHDRAWN', message);
    });
    renderRoutes('/admin/reports/3', admin);

    await user.click(await screen.findByRole('button', { name: '정지' }));
    await user.click(screen.getByRole('button', { name: '정지하기' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: '정지' })).not.toBeInTheDocument(),
    );
  });
});
