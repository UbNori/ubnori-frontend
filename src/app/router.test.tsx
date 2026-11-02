import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { paths } from './paths';
import { createQueryClient } from '@/shared/api';
import { routes } from './router';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe('라우팅', () => {
  it.each([
    [paths.home, '랜딩'],
    [paths.login, '로그인'],
    [paths.signup, '회원가입'],
    [paths.onboarding, '학적 인증'],
    [paths.lobby, '로비'],
    [paths.ranking, '랭킹'],
    [paths.me, '마이페이지'],
    [paths.admin, '관리자'],
  ])('%s 주소는 "%s" 화면을 보여 준다', (path, heading) => {
    renderAt(path);

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('관리자 화면은 하위 주소에서도 같은 화면을 보여 준다', () => {
    renderAt('/admin/verifications/12');

    expect(screen.getByRole('heading', { level: 1, name: '관리자' })).toBeInTheDocument();
  });

  it('게임 화면은 주소의 게임 번호를 읽는다', () => {
    renderAt(paths.game('abc-123'));

    expect(screen.getByRole('heading', { level: 1, name: '게임' })).toBeInTheDocument();
    expect(screen.getByText('게임 번호: abc-123')).toBeInTheDocument();
  });

  it('없는 주소는 안내 화면과 처음으로 가는 링크를 보여 준다', () => {
    renderAt('/no/such/page');

    expect(
      screen.getByRole('heading', { level: 1, name: '페이지를 찾을 수 없습니다' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '처음으로 돌아가기' })).toHaveAttribute('href', '/');
  });

  it('화면마다 문서 제목이 바뀐다', () => {
    renderAt(paths.login);

    expect(document.title).toBe('로그인 · 윱놀이');
  });

  it('화면 주소 상수가 실제 라우트와 맞는다', () => {
    // 상수에서 만든 주소로 이동해 404가 아닌 화면이 나와야 한다.
    for (const path of Object.values(paths).filter((p) => typeof p === 'string')) {
      const router = renderAt(path);
      expect(router.state.matches.at(-1)?.route.path).not.toBe('*');
      document.body.innerHTML = '';
    }
  });
});
