import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking } from '@/features/ranking/testing';
import { api } from '@/shared/api';
import { MyPage } from './MyPage';

const serve = () =>
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/verifications/me')
      return { accountStatus: 'ACTIVE', current: null, request: null };
    if (path === '/api/rankings/users')
      return {
        ranking: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
        me: null,
      };
    return { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 };
  });

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

describe('MyPage', () => {
  it('제목, 내 정보, 지난 판, 로그아웃이 있고 로비로 돌아갈 수 있다', async () => {
    serve();
    renderRanking(<MyPage />, { route: '/me', nickname: '윷꾼' });

    expect(screen.getByRole('heading', { level: 1, name: '마이페이지' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로비' })).toHaveAttribute('href', '/lobby');
    expect(screen.getByRole('region', { name: '내 정보' })).toHaveTextContent('윷꾼');
    expect(screen.getByRole('heading', { level: 2, name: '지난 판' })).toBeInTheDocument();
    expect(await screen.findByText('아직 둔 판이 없어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '로그아웃' })).toBeInTheDocument();
  });

  it('주소의 쪽으로 전적을 부른다', async () => {
    const get = serve();
    renderRanking(<MyPage />, { route: '/me?page=2' });

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        '/api/games/me',
        expect.objectContaining({ query: { page: 1, size: 10 } }),
      ),
    );
  });

  it('로그아웃을 누르면 서버에 알리고 이 기기의 로그인 상태를 지운다', async () => {
    serve();
    const post = vi.spyOn(api, 'post').mockResolvedValue(undefined);
    api.session.set({
      userId: 1,
      nickname: '윷꾼',
      accountStatus: 'ACTIVE',
      accessToken: 't',
      tokenType: 'Bearer',
      expiresIn: 1800,
    });
    renderRanking(<MyPage />, { route: '/me' });

    fireEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    await waitFor(() => expect(api.session.getAuth()).toBeNull());
    expect(post).toHaveBeenCalledWith('/api/auth/logout', undefined, { auth: false });
  });
});
