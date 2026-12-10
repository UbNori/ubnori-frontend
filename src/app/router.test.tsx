import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import { routes } from './router';
import { paths } from './paths';

afterEach(() => {
  vi.restoreAllMocks();
});

const admin = { auth: member('ACTIVE'), role: 'ADMIN' as const };

describe('라우팅', () => {
  it.each([
    [paths.home, {}, '우리 학교 이름 걸고, 윷 한 판'],
    [paths.login, {}, '로그인'],
    [paths.signup, {}, '입학 원서 쓰기'],
    [paths.terms, {}, '이용약관'],
    [paths.privacy, {}, '개인정보처리방침'],
    [paths.documentCollection, {}, '증명서 수집·이용 동의'],
    [paths.lobby, admin, '로비'],
    [paths.ranking, admin, '랭킹'],
    [paths.me, admin, '마이페이지'],
  ])('%s 주소는 알맞은 회원에게 "%s" 화면을 보여 준다', async (path, who, heading) => {
    renderRoutes(path, who);

    // 관리자 화면은 2단계 인증 상태를 먼저 확인하므로 기다린다
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('게임 화면은 주소의 판 번호로 판을 불러온다', async () => {
    renderRoutes(paths.game('3f6c0b6e-1d7a-4c52-9a0e-111111111111'), admin);

    expect(screen.getByRole('heading', { level: 1, name: '게임' })).toBeInTheDocument();
    expect(screen.getByText('판을 불러오는 중이에요')).toBeInTheDocument();
  });

  it('게임 화면은 판 번호 모양이 틀리면 없는 판이라고 알린다', async () => {
    renderRoutes(paths.game('abc-123'), admin);

    expect(await screen.findByText('없는 판이에요. 주소를 확인해 주세요.')).toBeInTheDocument();
  });

  it('없는 주소는 안내 화면과 처음으로 가는 링크를 보여 준다', () => {
    renderRoutes('/no/such/page');

    expect(
      screen.getByRole('heading', { level: 1, name: '판 밖으로 나갔어요' }),
    ).toBeInTheDocument();
    const home = screen.getByRole('link', { name: '처음으로 돌아가기' });
    expect(home).toHaveAttribute('href', '/');
    expect(home).toHaveClass('ub-btn');
  });

  it('화면마다 문서 제목이 바뀐다', () => {
    renderRoutes(paths.login);

    expect(document.title).toBe('로그인 · 윱놀이');
  });

  // 화면마다 머리가 하나여야 한다(빠지거나 두 개면 안 된다).
  it.each([
    [paths.lobby, admin],
    [paths.game('abc-123'), admin],
    [paths.login, {}],
    [paths.signup, {}],
    [paths.home, {}],
  ])('%s 화면에는 첫 화면으로 가는 로고 링크가 하나다', (path, who) => {
    renderRoutes(path, who);

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('자리표시 화면의 제목은 과잠 머리 안에 있다', () => {
    renderRoutes(paths.lobby, admin);

    expect(
      within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: '로비' }),
    ).toBeInTheDocument();
  });

  it('로그인 화면의 머리에는 숨긴 제목 "로그인"과 시안의 인사말이 있다', () => {
    renderRoutes(paths.login);
    const banner = within(screen.getByRole('banner'));

    expect(banner.getByRole('heading', { level: 1, name: '로그인' })).toHaveClass(
      'ub-visually-hidden',
    );
    expect(banner.getByText('오늘도 우리 학교 대표로')).toBeInTheDocument();
  });

  // 설계: 아직 없는 기능은 시안에 있어도 넣지 않는다.
  it.each([paths.login, paths.signup])('%s에는 아직 없는 소셜 로그인 버튼이 없다', (path) => {
    renderRoutes(path);

    expect(screen.queryByRole('button', { name: /카카오|Google|구글/ })).not.toBeInTheDocument();
  });

  it.each([paths.login, paths.signup])('%s는 로그인 확인 중에도 머리가 하나다', (path) => {
    renderRoutes(path, { status: 'loading' });

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it.each([paths.terms, paths.privacy, paths.documentCollection])(
    '%s는 제목과 시행일을 머리에 두고, h1은 하나다',
    (path) => {
      renderRoutes(path);
      const banner = within(screen.getByRole('banner'));

      expect(banner.getByRole('heading', { level: 1 })).toBeInTheDocument();
      expect(banner.getByText(/^시행일 /)).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    },
  );

  it.each([
    ['/no/such/page', {}],
    ['/admin/no-such-page', admin],
  ])('%s의 404에도 머리가 하나다', async (path, who) => {
    renderRoutes(path, who);

    expect(
      await screen.findByRole('heading', { level: 1, name: '판 밖으로 나갔어요' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  // 인증 화면에는 자기 머리가 없다. 잘못 친 관리자 주소에서 인증 화면이 떠도 머리는 남아야 한다.
  it('없는 관리자 주소에서 2단계 인증 화면이 떠도 머리가 하나 있다', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new ApiError(403, 'MFA_REQUIRED', '인증이 필요해요.'));
    renderRoutes('/admin/no-such-page', admin);

    expect(
      await screen.findByRole('heading', { level: 1, name: '2단계 인증' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  // 관리자 화면은 관리자 레이아웃이 머리를 한 번 그린다. 인증 확인 중·오류·등록·코드 입력·404 어디서나 머리가 하나여야 한다.
  describe('관리자 머리', () => {
    const expectOneAdminHeader = () => {
      expect(screen.getAllByRole('banner')).toHaveLength(1);
      expect(within(screen.getByRole('banner')).getByText('관리자')).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    };

    it('2단계 인증 코드 입력 화면', async () => {
      vi.spyOn(api, 'get').mockRejectedValue(new ApiError(403, 'MFA_REQUIRED', '인증이 필요해요.'));
      renderRoutes('/admin/verifications', admin);

      await screen.findByRole('heading', { level: 1, name: '2단계 인증' });
      expectOneAdminHeader();
    });

    it('2단계 인증 등록 화면', async () => {
      vi.spyOn(api, 'get').mockRejectedValue(
        new ApiError(403, 'MFA_SETUP_REQUIRED', '등록이 필요해요.'),
      );
      vi.spyOn(api, 'post').mockResolvedValue({
        secret: 'JBSWY3DPEHPK3PXP',
        otpauthUri: 'otpauth://totp/Ubnori:a@example.com?secret=JBSWY3DPEHPK3PXP',
      });
      renderRoutes('/admin/verifications', admin);

      await screen.findByRole('heading', { level: 1, name: '2단계 인증 등록' });
      expectOneAdminHeader();
    });

    it('인증 상태를 확인하는 동안', () => {
      vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}));
      renderRoutes('/admin/verifications', admin);

      expectOneAdminHeader();
    });

    it('인증 상태를 확인하지 못했을 때', async () => {
      vi.spyOn(api, 'get').mockRejectedValue(
        new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'),
      );
      renderRoutes('/admin/verifications', admin);

      await screen.findByRole('heading', { level: 1, name: '관리자' });
      expectOneAdminHeader();
    });

    it('관리자 404', async () => {
      vi.spyOn(api, 'get').mockResolvedValue({ content: [] });
      renderRoutes('/admin/no-such-page', admin);

      await screen.findByRole('heading', { level: 1, name: '판 밖으로 나갔어요' });
      expectOneAdminHeader();
    });
  });

  // 공통 머리를 없앴으니 어느 라우트에도 머리를 끄는 설정(handle)이 남아 있으면 안 된다.
  it('라우트에 머리 설정(handle)이 남아 있지 않다', () => {
    const withHandle: string[] = [];
    const visit = (list: typeof routes) => {
      for (const route of list) {
        if ('handle' in route && route.handle !== undefined)
          withHandle.push(route.path ?? '(레이아웃)');
        if (route.children) visit(route.children);
      }
    };
    visit(routes);

    expect(withHandle).toEqual([]);
  });

  // 모든 화면에 머리가 정확히 하나다(없거나 두 개면 안 된다).
  describe('모든 화면의 머리', () => {
    const mockApi = () =>
      vi.spyOn(api, 'get').mockImplementation(async (path) => {
        if (path === '/api/consents/me') return { allAgreed: true, items: [] };
        if (path === '/api/admin/verifications')
          return { items: [], totalElements: 0, totalPages: 0 };
        return [];
      });

    it.each([
      [paths.onboarding, { auth: member('PENDING_VERIFICATION') }],
      [paths.ranking, admin],
      [paths.me, admin],
      [paths.adminVerifications, admin],
      [paths.terms, {}],
    ])('%s에는 머리가 하나다', async (path, who) => {
      mockApi();
      renderRoutes(path, who);

      await screen.findAllByRole('banner');
      expect(screen.getAllByRole('banner')).toHaveLength(1);
      expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    });

    it('일반 회원이 관리자 주소에 가면 로비로 가고 머리가 하나다', async () => {
      mockApi();
      const router = renderRoutes(paths.adminVerifications, {
        auth: member('ACTIVE'),
        role: 'USER',
      });

      await screen.findByRole('heading', { level: 1, name: '로비' });
      expect(router.state.location.pathname).toBe(paths.lobby);
      expect(screen.getAllByRole('banner')).toHaveLength(1);
    });

    it('비회원이 관리자 주소에 가면 로그인으로 가고 머리가 하나다', () => {
      mockApi();
      const router = renderRoutes(paths.adminVerifications);

      expect(router.state.location.pathname).toBe(paths.login);
      expect(screen.getAllByRole('banner')).toHaveLength(1);
    });
  });

  it('화면 주소 상수가 실제 라우트와 맞는다', () => {
    // 상수에서 만든 주소로 이동해 404가 아닌 화면이 나와야 한다. 관리자라면 로그인·가입을 뺀 모든 화면에 들어간다.
    for (const path of Object.values(paths).filter((p) => typeof p === 'string')) {
      const router = renderRoutes(path, admin);
      expect(router.state.matches.at(-1)?.route.path).not.toBe('*');
      document.body.innerHTML = '';
    }
  });
});
