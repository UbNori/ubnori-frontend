import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { RootLayout } from './RootLayout';

describe('RootLayout', () => {
  // 모든 화면이 자기 머리를 그리므로, 틀은 머리를 그리지 않는다.
  it('화면 본문만 있는 라우트에는 머리(banner)를 그리지 않는다', () => {
    const router = createMemoryRouter(
      [{ element: <RootLayout />, children: [{ path: '/x', element: <main>본문</main> }] }],
      { initialEntries: ['/x'] },
    );
    render(<RouterProvider router={router} />);

    expect(screen.getByText('본문')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
  });
});
