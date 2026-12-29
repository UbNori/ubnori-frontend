import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('라우트 가드', () => {
  it('로그인 상태를 복원하는 동안은 판단을 미루고 로그인 화면으로 튕기지 않는다', () => {
    const router = renderRoutes('/lobby', { status: 'loading' });

    expect(screen.getByRole('status', { name: '로그인 상태를 확인하는 중' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/lobby');
  });

  // 모든 화면이 자기 머리를 그리므로, 로그인 상태를 복원하는 동안에도 머리가 있어야 한다.
  it('복원하는 동안에도 머리(첫 화면 링크)가 하나 있다', () => {
    renderRoutes('/lobby', { status: 'loading' });

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('관리자 주소도 복원하는 동안 머리가 두 개가 되지 않는다', () => {
    renderRoutes('/admin/verifications', { status: 'loading' });

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('관리자 주소는 복원하는 동안 관리자 머리가 하나 있다', () => {
    renderRoutes('/admin/verifications', { status: 'loading' });

    expect(within(screen.getByRole('banner')).getByText('관리자')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('학적 인증 화면도 자기 머리를 그리므로 복원하는 동안 머리가 하나다', () => {
    renderRoutes('/onboarding', { status: 'loading' });

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('비회원이 보호된 화면에 가면 로그인 화면으로 보내고, 원래 가려던 화면을 기억한다', () => {
    const router = renderRoutes('/ranking?week=3');

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.state).toEqual({ from: '/ranking?week=3' });
    expect(screen.getByRole('heading', { level: 1, name: '로그인' })).toBeInTheDocument();
  });

  it('인증 전 회원은 로비 같은 화면 대신 학적 인증 화면으로 보낸다', async () => {
    // 학적 인증 화면은 약관 동의 현황을 먼저 확인한다(이미 동의한 회원으로 둔다).
    vi.spyOn(api, 'get').mockImplementation(async (path) =>
      path === '/api/consents/me' ? { allAgreed: true, items: [] } : [],
    );
    const router = renderRoutes('/lobby', { auth: member('PENDING_VERIFICATION') });

    expect(router.state.location.pathname).toBe('/onboarding');
    expect(
      await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
  });

  it('이미 인증을 마친 회원이 학적 인증 화면에 오면 로비로 보낸다', () => {
    const router = renderRoutes('/onboarding', { auth: member('ACTIVE') });

    expect(router.state.location.pathname).toBe('/lobby');
  });

  it('로그인한 회원이 로그인·가입 화면에 오면 상태에 맞는 화면으로 보낸다', () => {
    expect(renderRoutes('/login', { auth: member('ACTIVE') }).state.location.pathname).toBe(
      '/lobby',
    );
    document.body.innerHTML = '';
    expect(renderRoutes('/signup', { auth: member('UNDER_REVIEW') }).state.location.pathname).toBe(
      '/onboarding',
    );
  });

  it('일반 회원이 관리자 화면에 가면 로비로 보낸다', () => {
    const router = renderRoutes('/admin/verifications', { auth: member('ACTIVE'), role: 'USER' });

    expect(router.state.location.pathname).toBe('/lobby');
  });

  it('랜딩과 404는 누구나 볼 수 있다', () => {
    renderRoutes('/');
    expect(
      screen.getByRole('heading', { level: 1, name: '우리 학교 이름 걸고, 윷 한 판' }),
    ).toBeInTheDocument();
  });
});

describe('라우트 가드: 서버에 못 닿을 때', () => {
  const offline = new ApiError(0, 'NETWORK_ERROR', '');
  const heading = (name: string) => screen.getByRole('heading', { level: 1, name });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(['/lobby', '/ranking', '/me', '/onboarding', '/admin/verifications'])(
    '%s에서 로그인으로 보내지 않고 알린다',
    (path) => {
      const router = renderRoutes(path, { restoreError: offline });

      expect(heading('서버에 연결할 수 없어요')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(path);
      expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    },
  );

  it('503이면 점검 중이라고 알린다', () => {
    renderRoutes('/lobby', { restoreError: new ApiError(503, 'UNKNOWN_ERROR', '') });

    expect(heading('지금 점검 중이에요')).toBeInTheDocument();
  });

  it('다시 시도는 지금 주소를 다시 연다', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    renderRoutes('/lobby', { restoreError: offline });

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('서버 문제가 아니면 지금처럼 로그인으로 간다', () => {
    const router = renderRoutes('/lobby', { restoreError: new ApiError(403, 'FORBIDDEN', '') });

    expect(router.state.location.pathname).toBe('/login');
  });

  it('로그인 화면은 서버에 못 닿아도 그대로다', () => {
    renderRoutes('/login', { restoreError: offline });

    expect(heading('로그인')).toBeInTheDocument();
  });

  it('로그인한 상태면 복원 오류가 남아 있어도 화면이 열린다', () => {
    renderRoutes('/lobby', { auth: member('ACTIVE'), restoreError: offline });

    expect(heading('로비')).toBeInTheDocument();
  });
});
