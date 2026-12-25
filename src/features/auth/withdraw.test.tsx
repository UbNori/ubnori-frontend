import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRouterProvider } from '@/app/AppRouterProvider';
import { routes } from '@/app/router';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { member } from '@/test/renderRoutes';
import { AuthProvider } from './AuthProvider';

const user = userEvent.setup();

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  api.session.clear();
});

const emptyPage = { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 };

/** 학적 인증 화면이 부르는 조회. consents가 null이면 약관 불러오기가 실패한다. */
const serveOnboarding = (status: string, consents: boolean | null = true) =>
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/verifications/me')
      return { accountStatus: status, current: null, request: null };
    if (path === '/api/consents/me') {
      if (consents === null) throw new ApiError(400, 'UNKNOWN_ERROR', '서버에 문제가 생겼습니다.');
      return { allAgreed: consents, items: [] };
    }
    return [];
  });

/** 화면이 부르는 조회를 흉내 낸다. */
const serve = () =>
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/verifications/me')
      return { accountStatus: 'ACTIVE', current: null, request: null };
    if (path === '/api/rankings/users') return { ranking: emptyPage, me: null };
    if (path === '/api/games/me') return emptyPage;
    return [];
  });

/**
 * 로그인 상태가 실제로 바뀌어야 라우트 가드까지 시험되므로, 고정 상태를 쓰는 renderRoutes 대신 진짜 AuthProvider로
 * 앱의 라우트를 그린다.
 */
function start(path: string, status: Parameters<typeof member>[0] = 'ACTIVE') {
  api.session.set(member(status));
  vi.spyOn(api, 'restoreSession').mockResolvedValue(null);
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <AuthProvider>
        <AppRouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

const openDialog = async () => {
  await user.click(await screen.findByRole('button', { name: '회원 탈퇴' }));
  return screen.getByRole('dialog', { name: '정말 탈퇴할까요?' });
};

const submit = () => user.click(screen.getByRole('button', { name: '탈퇴하기' }));

describe('회원 탈퇴', () => {
  it('회원 탈퇴를 누르면 안내와 비밀번호 칸이 있는 창이 열리고 아무것도 보내지 않는다', async () => {
    serve();
    const post = vi.spyOn(api, 'post').mockResolvedValue(undefined);
    start('/me');

    const dialog = await openDialog();

    for (const line of [
      '탈퇴하면 되돌릴 수 없어요.',
      '이메일·비밀번호·닉네임과 올린 증명서 파일을 지워요.',
      "지난 판은 상대에게 '탈퇴한 회원'으로 남고, 학교 점수와 동의·심사 기록은 남아요.",
    ]) {
      expect(dialog).toHaveTextContent(line);
    }
    const field = within(dialog).getByLabelText('비밀번호');
    expect(field).toHaveAttribute('type', 'password');
    expect(field).toHaveAttribute('autocomplete', 'current-password');
    expect(field).toHaveAttribute('maxlength', '64');
    expect(field).toHaveFocus();
    expect(post).not.toHaveBeenCalled();
  });

  it('비밀번호가 비면 보내지 않고 알린다', async () => {
    serve();
    const post = vi.spyOn(api, 'post').mockResolvedValue(undefined);
    start('/me');
    await openDialog();

    await submit();

    expect(screen.getByLabelText('비밀번호')).toHaveAccessibleDescription(
      '비밀번호를 입력해 주세요.',
    );
    expect(post).not.toHaveBeenCalled();
  });

  it('성공하면 첫 화면으로 가서 알리고 로그인 상태를 지운다', async () => {
    serve();
    const post = vi.spyOn(api, 'post').mockResolvedValue(undefined);
    const router = start('/me');
    await openDialog();

    await user.type(screen.getByLabelText('비밀번호'), 'pass1234');
    await submit();

    await waitFor(() => expect(api.session.getAuth()).toBeNull());
    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByText('탈퇴가 끝났어요.')).toBeInTheDocument();
    expect(screen.queryByText(/로그인이 만료/)).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // 옵션 인자가 없어야 한다: 접근 토큰이 만료됐으면 client가 재발급하고 다시 보낸다.
    expect(post.mock.calls).toEqual([['/api/auth/withdraw', { password: 'pass1234' }]]);
  });

  it('비밀번호가 틀리면 칸 아래에 알리고 초점을 두며 로그인은 유지한다', async () => {
    serve();
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(400, 'WITHDRAW_PASSWORD_MISMATCH', '비밀번호가 올바르지 않습니다.'),
    );
    const router = start('/me');
    await openDialog();

    await user.type(screen.getByLabelText('비밀번호'), 'wrong999');
    await submit();

    const field = screen.getByLabelText('비밀번호');
    await waitFor(() => expect(field).toHaveAccessibleDescription('비밀번호가 올바르지 않습니다.'));
    expect(field).toHaveFocus();
    expect(router.state.location.pathname).toBe('/me');
    expect(api.session.getAuth()).not.toBeNull();
  });

  it('진행 중인 판이 있으면 창에 이유를 보이고, 닫았다 열면 비어 있다', async () => {
    serve();
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(
        409,
        'WITHDRAW_GAME_IN_PROGRESS',
        '진행 중인 판이 끝난 뒤에 탈퇴할 수 있습니다.',
      ),
    );
    start('/me');
    const dialog = await openDialog();

    await user.type(screen.getByLabelText('비밀번호'), 'pass1234');
    await submit();

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      '진행 중인 판이 끝난 뒤에 탈퇴할 수 있습니다.',
    );
    await user.click(within(dialog).getByRole('button', { name: '취소' }));
    const again = await openDialog();
    expect(within(again).getByLabelText('비밀번호')).toHaveValue('');
    expect(within(again).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('보내는 동안에는 닫히지 않고 두 번 보내지 않는다', async () => {
    serve();
    let finish!: () => void;
    const post = vi
      .spyOn(api, 'post')
      .mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    start('/me');
    await openDialog();

    await user.type(screen.getByLabelText('비밀번호'), 'pass1234{Enter}{Enter}');
    await user.click(screen.getByRole('button', { name: /탈퇴하기/ }));

    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '취소' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: '정말 탈퇴할까요?' })).toBeInTheDocument();

    // 끝내 주지 않으면 전역 세션의 만료 미룸이 다음 테스트까지 남는다.
    finish();
    await waitFor(() => expect(api.session.getAuth()).toBeNull());
  });
});

describe('학적 인증 화면의 회원 탈퇴', () => {
  it.each([
    ['약관 동의 전', 'PENDING_VERIFICATION', false, '약관에 동의해 주세요'],
    ['약관 동의 후', 'PENDING_VERIFICATION', true, '어느 학교 대표인가요?'],
    ['심사 중', 'UNDER_REVIEW', true, '심사 중이에요'],
    ['반려', 'REJECTED', true, '인증이 반려되었어요'],
    ['약관 불러오기 실패', 'PENDING_VERIFICATION', null, '서버에 문제가 생겼습니다.'],
  ] as const)('%s 화면에도 회원 탈퇴가 하나 있다', async (_, status, consents, text) => {
    serveOnboarding(status, consents);
    start('/onboarding', status);

    expect(await screen.findByText(text, {}, { timeout: 3000 })).toBeInTheDocument();

    expect(screen.getAllByRole('button', { name: '회원 탈퇴' })).toHaveLength(1);
  });

  it('심사 중 화면에서 탈퇴하면 첫 화면으로 가고 현황을 더 묻지 않는다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const get = serveOnboarding('UNDER_REVIEW');
    vi.spyOn(api, 'post').mockResolvedValue(undefined);
    const router = start('/onboarding', 'UNDER_REVIEW');
    const asked = () => get.mock.calls.filter(([p]) => p === '/api/verifications/me').length;
    await openDialog();

    await user.type(screen.getByLabelText('비밀번호'), 'pass1234');
    await submit();

    await waitFor(() => expect(api.session.getAuth()).toBeNull());
    expect(router.state.location.pathname).toBe('/');
    const before = asked();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(asked()).toBe(before);
  });
});

/** 서버를 흉내 낸다. 진짜 client를 거치므로 401 → 재발급 → 만료 처리까지 그대로 돈다. */
function stubServer() {
  let committed = false;
  let answer!: (response: Response) => void;
  const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }));
  const fail = (status: number, code: string, message = code) =>
    new Response(JSON.stringify({ success: false, error: { code, message } }), { status });
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: URL) => {
    const path = url.pathname;
    calls.push(path);
    if (path === '/api/auth/withdraw') {
      // 서버는 커밋한 뒤 파일을 지우고 나서 응답한다. 그사이 이 회원의 접근 토큰은 이미 막혀 있다.
      committed = true;
      return new Promise<Response>((resolve) => (answer = resolve));
    }
    if (path === '/api/auth/refresh') return fail(401, 'INVALID_REFRESH_TOKEN');
    if (path === '/api/verifications/me') {
      return committed
        ? fail(401, 'UNAUTHORIZED')
        : ok({ accountStatus: 'UNDER_REVIEW', current: null, request: null });
    }
    return ok([]);
  });
  return {
    calls,
    succeed: () => answer(ok(null)),
    refuse: () => answer(fail(409, 'WITHDRAW_GAME_IN_PROGRESS', '판이 끝난 뒤에')),
  };
}

/** 심사 중 화면에서 탈퇴를 보내 놓고, 응답 전에 현황 폴링이 401을 받게 한다. */
async function withdrawWhilePolling() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const server = stubServer();
  const router = start('/onboarding', 'UNDER_REVIEW');
  const visited: string[] = [];
  router.subscribe((state) => visited.push(state.location.pathname));
  await openDialog();
  await user.type(screen.getByLabelText('비밀번호'), 'pass1234');
  await submit();
  await vi.advanceTimersByTimeAsync(31_000);
  await waitFor(() => expect(server.calls).toContain('/api/auth/refresh'));
  return { server, router, visited };
}

describe('탈퇴 요청이 처리되는 동안의 만료', () => {
  it('성공하면 로그인 화면을 거치지 않고, 만료 알림 없이 첫 화면으로 간다', async () => {
    const { server, router, visited } = await withdrawWhilePolling();

    server.succeed();

    await waitFor(() => expect(api.session.getAuth()).toBeNull());
    expect(await screen.findByText('탈퇴가 끝났어요.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
    expect(visited).not.toContain('/login');
    expect(screen.queryByText(/로그인이 만료/)).not.toBeInTheDocument();
  });

  it('실패하면 미뤄 둔 만료를 그때 처리한다', async () => {
    const { server, router } = await withdrawWhilePolling();

    server.refuse();

    await waitFor(() => expect(api.session.getAuth()).toBeNull());
    expect(await screen.findByText(/로그인이 만료/)).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});
