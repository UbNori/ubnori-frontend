import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { api, createQueryClient } from '@/shared/api';
import { member } from '@/test/renderRoutes';
import { putFile } from './s3Upload';

vi.mock('./s3Upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./s3Upload')>()),
  putFile: vi.fn(),
}));

const school = {
  id: 7,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#14213D',
  symbolUrl: null,
};
const request = (over: Record<string, unknown>) => ({
  id: 5,
  type: 'INITIAL',
  status: 'REJECTED',
  universityId: 7,
  universityName: school.name,
  academicStatus: 'ENROLLED',
  submittedAt: '2026-11-07T03:00:00Z',
  reviewedAt: '2026-11-07T05:00:00Z',
  rejectReason: 'UNREADABLE',
  rejectMemo: null,
  ...over,
});

const user = userEvent.setup({ applyAccept: false });

beforeEach(() => {
  vi.mocked(putFile).mockResolvedValue(undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

describe('반려 뒤 다시 신청', () => {
  it('다시 신청하면 지난 반려 현황이 아니라 새 신청의 심사 중 화면이 보인다', async () => {
    let applied = false;
    vi.spyOn(api, 'get').mockImplementation(async (path) => {
      if (path === '/api/verifications/me') {
        // 서버는 다시 신청한 뒤에는 심사 중과 새 신청을 준다
        return applied
          ? {
              accountStatus: 'UNDER_REVIEW',
              request: request({ id: 6, status: 'SUBMITTED', rejectReason: null }),
            }
          : { accountStatus: 'REJECTED', current: null, request: request({}) };
      }
      if (path === '/api/consents/me') return { allAgreed: true, items: [] };
      return [school];
    });
    vi.spyOn(api, 'post').mockImplementation(async (path: string, body?: unknown) => {
      if (path === '/api/verifications/upload-url') {
        return {
          uploadUrl: 'https://s3.example/x',
          key: 'verifications/1/new.pdf',
          expiresAt: '2026-11-07T00:05:00Z',
          headers: { 'Content-Type': (body as { contentType: string }).contentType },
        };
      }
      applied = true;
      return { accountStatus: 'UNDER_REVIEW' };
    });
    vi.spyOn(api, 'restoreSession').mockImplementation(async () => {
      const auth = member('REJECTED');
      api.session.set(auth);
      return auth;
    });
    const router = createMemoryRouter(routes, { initialEntries: ['/onboarding'] });
    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    );

    await user.click(await screen.findByRole('button', { name: '다시 신청하기' }));
    await user.click(await screen.findByLabelText(/샘플대학교 한울/));
    await user.click(screen.getByLabelText('재학'));
    await user.click(screen.getByRole('button', { name: '다음: 증명서 올리기' }));
    await user.upload(
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
      new File([new Uint8Array(100)], '새증명서.pdf', { type: 'application/pdf' }),
    );
    await screen.findByText('올리기 완료');
    await user.click(screen.getByRole('button', { name: '인증 신청하기' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: '심사 중이에요' }),
    ).toBeInTheDocument();
    // 잠시 뒤에도 반려 현황으로 되돌아가지 않는다
    await new Promise((resolve) => setTimeout(resolve, 300));
    await waitFor(() => expect(api.session.getAuth()?.accountStatus).toBe('UNDER_REVIEW'));
    expect(screen.getByRole('heading', { level: 1, name: '심사 중이에요' })).toBeInTheDocument();
  });
});
