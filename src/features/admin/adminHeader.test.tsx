import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { AdminHeader } from './AdminHeader';

describe('관리자 머리', () => {
  it('첫 화면으로 가는 로고 링크와 "관리자" 글자가 있고, 제목(h1)은 없다', () => {
    render(
      <MemoryRouter>
        <AdminHeader />
      </MemoryRouter>,
    );
    const banner = screen.getByRole('banner');

    expect(within(banner).getByRole('link', { name: '윱놀이 홈' })).toHaveAttribute('href', '/');
    expect(within(banner).getByText('관리자')).toBeInTheDocument();
    expect(within(banner).queryByRole('heading')).not.toBeInTheDocument();
  });
});
