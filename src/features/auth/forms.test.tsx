import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RootLayout } from '@/app/RootLayout';
import { LoginPage } from '@/pages/LoginPage';
import { SignupPage } from '@/pages/SignupPage';
import { api, ApiError, createQueryClient, type AuthResponse } from '@/shared/api';

const auth = (accountStatus: AuthResponse['accountStatus']): AuthResponse => ({
  userId: 1,
  nickname: '윷꾼',
  accountStatus,
  accessToken: 'tok-1',
  tokenType: 'Bearer',
  expiresIn: 1800,
});

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <RootLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/signup', element: <SignupPage /> },
          { path: '/lobby', element: <h1>로비 화면</h1> },
          { path: '/onboarding', element: <h1>인증 화면</h1> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

describe('로그인 화면', () => {
  it('빈 채로 제출하면 서버에 보내지 않고 칸별 오류를 보이며 첫 칸에 포커스한다', async () => {
    const post = vi.spyOn(api, 'post');
    renderAt('/login');

    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(screen.getByLabelText('이메일')).toHaveAccessibleDescription('이메일을 입력해 주세요.');
    expect(screen.getByLabelText('비밀번호')).toBeInvalid();
    expect(screen.getByLabelText('이메일')).toHaveFocus();
    expect(post).not.toHaveBeenCalled();
  });

  it('인증 완료 회원은 로비로 보낸다', async () => {
    vi.spyOn(api, 'post').mockResolvedValue(auth('ACTIVE'));
    renderAt('/login');

    await userEvent.type(screen.getByLabelText('이메일'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(await screen.findByRole('heading', { name: '로비 화면' })).toBeInTheDocument();
  });

  it('인증 전 회원은 학적 인증 화면으로 보낸다', async () => {
    vi.spyOn(api, 'post').mockResolvedValue(auth('PENDING_VERIFICATION'));
    renderAt('/login');

    await userEvent.type(screen.getByLabelText('이메일'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(await screen.findByRole('heading', { name: '인증 화면' })).toBeInTheDocument();
  });

  it('로그인 정보가 틀리면 서버 메시지를 알림으로 보여 주고 화면에 머문다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(401, 'INVALID_CREDENTIALS', '이메일 또는 비밀번호가 올바르지 않습니다.'),
    );
    renderAt('/login');

    await userEvent.type(screen.getByLabelText('이메일'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '이메일 또는 비밀번호가 올바르지 않습니다.',
    );
    expect(screen.getByRole('heading', { level: 1, name: '로그인' })).toBeInTheDocument();
  });

  it('고치려고 입력하면 오류 표시가 사라진다', async () => {
    renderAt('/login');
    await userEvent.click(screen.getByRole('button', { name: '로그인' }));

    await userEvent.type(screen.getByLabelText('이메일'), 'a');

    expect(screen.getByLabelText('이메일')).not.toHaveAttribute('aria-invalid');
  });

  it('처리 중에는 버튼이 잠겨 두 번 제출되지 않는다', async () => {
    const post = vi.spyOn(api, 'post').mockReturnValue(new Promise(() => {}));
    renderAt('/login');
    await userEvent.type(screen.getByLabelText('이메일'), 'a@b.co');
    await userEvent.type(screen.getByLabelText('비밀번호'), 'pw');

    await userEvent.click(screen.getByRole('button', { name: '로그인' }));
    const busy = await screen.findByRole('button', { name: '로그인' });
    await userEvent.click(busy);

    expect(busy).toBeDisabled();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('가입 화면으로 가는 링크가 있다', () => {
    renderAt('/login');

    expect(screen.getByRole('link', { name: '회원가입' })).toHaveAttribute('href', '/signup');
  });
});

async function fillSignup(overrides: Partial<Record<string, string>> = {}) {
  const values = {
    이메일: 'a@b.co',
    비밀번호: 'Passw0rd1',
    '비밀번호 확인': 'Passw0rd1',
    닉네임: '윷꾼',
    ...overrides,
  };
  for (const [label, value] of Object.entries(values)) {
    await userEvent.type(screen.getByLabelText(label), value);
  }
}

describe('회원가입 화면', () => {
  it('규칙에 어긋나면 서버에 보내지 않고 칸별로 알린다', async () => {
    const post = vi.spyOn(api, 'post');
    renderAt('/signup');

    await fillSignup({ 비밀번호: 'abcdefgh', '비밀번호 확인': 'abcdefgh', 닉네임: '가' });
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    expect(screen.getByLabelText('비밀번호')).toBeInvalid();
    expect(screen.getByLabelText('닉네임')).toBeInvalid();
    expect(post).not.toHaveBeenCalled();
  });

  it('비밀번호 확인이 다르면 막는다', async () => {
    const post = vi.spyOn(api, 'post');
    renderAt('/signup');

    await fillSignup({ '비밀번호 확인': 'Different1' });
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    expect(screen.getByLabelText('비밀번호 확인')).toHaveAccessibleDescription(
      '비밀번호가 서로 다릅니다.',
    );
    expect(post).not.toHaveBeenCalled();
  });

  it('가입에 성공하면 자동 로그인되어 학적 인증 화면으로 간다(확인 칸은 서버로 보내지 않는다)', async () => {
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValueOnce({ userId: 1 })
      .mockResolvedValueOnce(auth('PENDING_VERIFICATION'));
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    expect(await screen.findByRole('heading', { name: '인증 화면' })).toBeInTheDocument();
    expect(post.mock.calls[0]).toEqual([
      '/api/auth/signup',
      { email: 'a@b.co', password: 'Passw0rd1', nickname: '윷꾼' },
      { auth: false },
    ]);
  });

  it('이미 가입된 이메일이면 이메일 칸에 서버 메시지를 보여 준다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(409, 'EMAIL_ALREADY_EXISTS', '이미 가입된 이메일입니다.'),
    );
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    await waitFor(() =>
      expect(screen.getByLabelText('이메일')).toHaveAccessibleDescription(
        '이미 가입된 이메일입니다.',
      ),
    );
    expect(screen.getByLabelText('이메일')).toHaveFocus();
  });

  it('이미 쓰는 닉네임이면 닉네임 칸에 보여 준다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(409, 'NICKNAME_ALREADY_EXISTS', '이미 사용 중인 닉네임입니다.'),
    );
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    await waitFor(() =>
      expect(screen.getByLabelText('닉네임')).toHaveAccessibleDescription(
        expect.stringContaining('이미 사용 중인 닉네임입니다.'),
      ),
    );
  });

  it('서버가 필드별 오류를 보내면 해당 칸에 보여 준다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', [
        { field: 'email', reason: '서버가 거절한 이메일입니다.' },
      ]),
    );
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    await waitFor(() => expect(screen.getByLabelText('이메일')).toBeInvalid());
  });

  it('가입은 됐는데 자동 로그인이 실패하면 안내하고 로그인 화면으로 보낸다', async () => {
    vi.spyOn(api, 'post')
      .mockResolvedValueOnce({ userId: 1 })
      .mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', '끊김'));
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    expect(await screen.findByRole('heading', { level: 1, name: '로그인' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('가입이 완료되었습니다');
  });

  it('서버에 닿지 못하면 폼 위에 알림을 보여 준다', async () => {
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없습니다.'),
    );
    renderAt('/signup');

    await fillSignup();
    await userEvent.click(screen.getByRole('button', { name: '가입하기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('서버에 연결할 수 없습니다.');
  });
});
