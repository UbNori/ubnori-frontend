import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { member, renderRoutes } from '@/test/renderRoutes';

// 화면을 그리다 오류가 나는 상황을 만든다. 관리자 2단계 인증 문은 통과시키되, 문 자체가 깨지는 경우도 만든다.
const gate = vi.hoisted(() => ({ broken: false }));
vi.mock('@/pages/LandingPage', () => ({
  LandingPage: () => {
    throw new Error('boom');
  },
}));
vi.mock('@/features/admin/verifications/VerificationListPage', () => ({
  VerificationListPage: () => {
    throw new Error('boom');
  },
}));
vi.mock('@/features/admin/AdminMfaGate', async () => {
  const { Outlet } = await import('react-router');
  return {
    AdminMfaGate: () => {
      if (gate.broken) {
        throw new Error('boom');
      }
      return <Outlet />;
    },
  };
});

const heading = () => screen.getByRole('heading', { level: 1, name: '문제가 생겼어요' });

beforeEach(() => {
  // React와 라우터가 잡은 오류를 콘솔에 적는다.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  gate.broken = false;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('화면이 깨졌을 때', () => {
  it('안내와 두 가지 길을 보인다', () => {
    renderRoutes('/');

    expect(heading()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeInTheDocument();
    // 앱을 새로 열어 깨진 상태를 버린다: 라우터 링크가 아니라 보통 링크다.
    const home = screen.getByRole('link', { name: '처음으로' });
    expect(home).toHaveAttribute('href', '/');
    expect(screen.queryByText(/boom/)).not.toBeInTheDocument();
    // 라우터 링크는 클릭의 기본 동작(새로 열기)을 막는다.
    expect(fireEvent.click(home)).toBe(true);
  });

  it('관리자 화면의 오류는 관리자 머리를 한 번만 둔다', () => {
    renderRoutes('/admin/verifications', { auth: member('ACTIVE'), role: 'ADMIN' });

    expect(heading()).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    expect(within(screen.getByRole('banner')).getByText('관리자')).toBeInTheDocument();
  });

  it('관리자 2단계 인증 화면이 깨져도 관리자 머리를 둔다', () => {
    gate.broken = true;
    renderRoutes('/admin/verifications', { auth: member('ACTIVE'), role: 'ADMIN' });

    expect(heading()).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    expect(within(screen.getByRole('banner')).getByText('관리자')).toBeInTheDocument();
  });

  it('다시 불러오기는 지금 주소를 다시 연다', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    renderRoutes('/');

    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
