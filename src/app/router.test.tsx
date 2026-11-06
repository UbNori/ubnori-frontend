import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { member, renderRoutes } from '@/test/renderRoutes';
import { paths } from './paths';

afterEach(() => {
  vi.restoreAllMocks();
});

const admin = { auth: member('ACTIVE'), role: 'ADMIN' as const };

describe('라우팅', () => {
  it.each([
    [paths.home, {}, '우리 학교 마스코트를 졸업시켜라'],
    [paths.login, {}, '로그인'],
    [paths.signup, {}, '회원가입'],
    [paths.onboarding, { auth: member('UNDER_REVIEW') }, '학적 인증'],
    [paths.terms, {}, '이용약관'],
    [paths.privacy, {}, '개인정보처리방침'],
    [paths.documentCollection, {}, '증명서 수집·이용 동의'],
    [paths.lobby, admin, '로비'],
    [paths.ranking, admin, '랭킹'],
    [paths.me, admin, '마이페이지'],
    [paths.admin, admin, '관리자'],
  ])('%s 주소는 알맞은 회원에게 "%s" 화면을 보여 준다', (path, who, heading) => {
    renderRoutes(path, who);

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('관리자 화면은 하위 주소에서도 같은 화면을 보여 준다', () => {
    renderRoutes('/admin/verifications/12', admin);

    expect(screen.getByRole('heading', { level: 1, name: '관리자' })).toBeInTheDocument();
  });

  it('게임 화면은 주소의 게임 번호를 읽는다', () => {
    renderRoutes(paths.game('abc-123'), admin);

    expect(screen.getByRole('heading', { level: 1, name: '게임' })).toBeInTheDocument();
    expect(screen.getByText('게임 번호: abc-123')).toBeInTheDocument();
  });

  it('없는 주소는 안내 화면과 처음으로 가는 링크를 보여 준다', () => {
    renderRoutes('/no/such/page');

    expect(
      screen.getByRole('heading', { level: 1, name: '페이지를 찾을 수 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '처음으로 돌아가기' })).toHaveAttribute('href', '/');
  });

  it('화면마다 문서 제목이 바뀐다', () => {
    renderRoutes(paths.login);

    expect(document.title).toBe('로그인 · 윱놀이');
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
