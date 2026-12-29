import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, type AuthResponse } from '@/shared/api';
import { AuthProvider } from './AuthProvider';
import { useAuth } from './authContext';

const member: AuthResponse = {
  userId: 1,
  nickname: '윷꾼',
  accountStatus: 'ACTIVE',
  accessToken: 'tok-1',
  tokenType: 'Bearer',
  expiresIn: 1800,
};

function Probe() {
  const { status, auth, restoreError } = useAuth();
  return (
    <p>
      {status}|{auth?.nickname ?? '비회원'}|{restoreError ? '오류' : '정상'}
    </p>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

describe('AuthProvider', () => {
  it('복원하는 동안은 loading, 끝나면 회원 정보를 보여 준다', async () => {
    vi.spyOn(api, 'restoreSession').mockImplementation(async () => {
      api.session.set(member);
      return member;
    });

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText(/^loading/)).toBeInTheDocument();

    expect(await screen.findByText('ready|윷꾼|정상')).toBeInTheDocument();
  });

  it('로그인한 적 없으면 비회원으로 준비 완료', async () => {
    vi.spyOn(api, 'restoreSession').mockResolvedValue(null);

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(await screen.findByText('ready|비회원|정상')).toBeInTheDocument();
  });

  it('서버 오류는 비회원과 구분해 알린다', async () => {
    vi.spyOn(api, 'restoreSession').mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', '오류'));

    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );

    expect(await screen.findByText('ready|비회원|오류')).toBeInTheDocument();
  });

  it('복원에 실패한 뒤 로그인에 성공하면 그 오류를 잊는다', async () => {
    vi.spyOn(api, 'restoreSession').mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', '오류'));
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText('ready|비회원|오류');

    act(() => api.session.set(member));
    expect(screen.getByText('ready|윷꾼|정상')).toBeInTheDocument();

    act(() => api.session.clear());
    expect(screen.getByText('ready|비회원|정상')).toBeInTheDocument();
  });

  it('로그인·로그아웃으로 세션이 바뀌면 화면도 따라 바뀐다', async () => {
    vi.spyOn(api, 'restoreSession').mockResolvedValue(null);
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await screen.findByText('ready|비회원|정상');

    act(() => api.session.set(member));
    expect(screen.getByText('ready|윷꾼|정상')).toBeInTheDocument();

    act(() => api.session.clear());
    expect(screen.getByText('ready|비회원|정상')).toBeInTheDocument();
  });

  it('Provider 밖에서 쓰면 이유를 알려 준다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow('AuthProvider');
  });
});
