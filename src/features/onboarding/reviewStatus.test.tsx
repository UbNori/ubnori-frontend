import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '@/app/router';
import { AuthProvider } from '@/features/auth/AuthProvider';
import type { University } from '@/features/university/api';
import { api, ApiError, createQueryClient, type AccountStatus } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import { rejectReasonText } from './rejectReason';
import type { MyVerification, RejectReason } from './statusApi';

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

const request = (over: Partial<NonNullable<MyVerification['request']>> = {}) => ({
  id: 5,
  type: 'INITIAL' as const,
  status: 'SUBMITTED' as const,
  universityId: 1,
  universityName: '샘플대학교 한울',
  academicStatus: 'ON_LEAVE' as const,
  submittedAt: '2026-11-07T03:00:00Z',
  reviewedAt: null,
  rejectReason: null,
  rejectMemo: null,
  ...over,
});

function mockServer(me: MyVerification | ApiError, schools: University[] | ApiError = []) {
  return vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/universities') {
      if (schools instanceof ApiError) throw schools;
      return schools;
    }
    if (path === '/api/verifications/me') {
      if (me instanceof ApiError) throw me;
      return me;
    }
    if (path === '/api/consents/me') return { allAgreed: true, items: [] };
    return [];
  });
}

describe('심사 중 화면', () => {
  it('신청 내용과 예상 소요 시간, 규칙 링크를 보여 준다', async () => {
    mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: request() });
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });

    expect(
      await screen.findByRole('heading', { level: 1, name: '심사 중이에요' }),
    ).toBeInTheDocument();
    expect(screen.getByText('24시간 안에')).toBeInTheDocument();
    expect(screen.getByText('샘플대학교 한울')).toBeInTheDocument();
    expect(screen.getByText('휴학')).toBeInTheDocument();
    // 신청 시각은 한국 시간으로 보여 준다(UTC 03:00 = 서울 12:00)
    expect(screen.getByText(/2026\. 11\. 7\..*12:00/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '윷놀이 규칙' })).toHaveAttribute(
      'href',
      '/#landing-rules',
    );
  });

  it('머리에 제목과 4단계 중 4단계가 있고, 홈 링크는 하나다', async () => {
    mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: request() });
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });
    const title = await screen.findByRole('heading', { level: 1, name: '심사 중이에요' });
    const banner = screen.getByRole('banner');

    expect(banner).toContainElement(title);
    expect(within(banner).getByRole('list', { name: '4단계 중 4단계' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('결과 확인하기를 누르면 현황을 다시 받아 온다', async () => {
    const get = mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: request() });
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });
    await screen.findByRole('heading', { name: '심사 중이에요' });
    get.mockClear();

    await userEvent.click(screen.getByRole('button', { name: '결과 확인하기' }));

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/api/verifications/me', expect.anything()),
    );
  });

  it('결과를 기다리는 동안 30초마다 현황을 다시 확인한다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const get = mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: request() });
      renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });
      await screen.findByRole('heading', { name: '심사 중이에요' });
      const asked = () =>
        get.mock.calls.filter(([path]) => path === '/api/verifications/me').length;
      expect(asked()).toBe(1);

      await vi.advanceTimersByTimeAsync(31_000);

      expect(asked()).toBeGreaterThanOrEqual(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('현황을 불러오지 못하면 오류와 다시 시도 버튼을 보인다', async () => {
    mockServer(new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'));
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });

    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    // 현황을 못 받아도 머리는 있고 하나다.
    expect(
      within(screen.getByRole('banner')).getByRole('heading', { level: 1, name: '심사 중이에요' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('서버의 계정 상태가 달라졌으면(심사가 끝났으면) 로그인 상태를 서버 기준으로 맞춘다', async () => {
    mockServer({
      accountStatus: 'ACTIVE',
      current: null,
      request: request({ status: 'APPROVED' }),
    });
    api.session.set(member('UNDER_REVIEW'));
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });

    await waitFor(() => expect(api.session.getAuth()?.accountStatus).toBe('ACTIVE'));
  });

  it('승인되면 학적 인증 화면에서 로비로 저절로 넘어간다', async () => {
    mockServer({
      accountStatus: 'ACTIVE',
      current: null,
      request: request({ status: 'APPROVED' }),
    });
    // 처음 부를 때만 "심사 중"으로 복구한다. 로비가 연결하려고 다시 불러도 이미 바뀐 상태를 되돌리지 않는다.
    vi.spyOn(api, 'restoreSession').mockImplementation(async () => {
      const auth = api.session.getAuth() ?? member('UNDER_REVIEW');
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

    expect(await screen.findByRole('heading', { level: 1, name: '로비' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/lobby');
  });
});

describe('반려 화면', () => {
  const rejected = (reason: RejectReason, memo: string | null = null): MyVerification => ({
    accountStatus: 'REJECTED' as AccountStatus,
    current: null,
    request: request({ status: 'REJECTED', rejectReason: reason, rejectMemo: memo }),
  });

  it.each(Object.keys(rejectReasonText) as RejectReason[])(
    '반려 사유 %s를 안내한다',
    async (reason) => {
      mockServer(rejected(reason));
      renderRoutes('/onboarding', { auth: member('REJECTED') });

      expect(
        await screen.findByRole('heading', { level: 1, name: '인증이 반려되었어요' }),
      ).toBeInTheDocument();
      expect(screen.getByText(rejectReasonText[reason])).toBeInTheDocument();
    },
  );

  it('머리에는 단계 표시 대신 다시 신청할 수 있다는 안내가 있다', async () => {
    mockServer(rejected('UNREADABLE'));
    renderRoutes('/onboarding', { auth: member('REJECTED') });
    const title = await screen.findByRole('heading', { level: 1, name: '인증이 반려되었어요' });
    const banner = screen.getByRole('banner');

    expect(banner).toContainElement(title);
    expect(within(banner).getByText('서류를 고쳐 다시 신청할 수 있어요.')).toBeInTheDocument();
    expect(within(banner).queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('현황을 불러오지 못해도 머리(제목 "인증이 반려되었어요")가 하나 있다', async () => {
    mockServer(new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'));
    renderRoutes('/onboarding', { auth: member('REJECTED') });

    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
    expect(
      within(screen.getByRole('banner')).getByRole('heading', {
        level: 1,
        name: '인증이 반려되었어요',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('관리자 메모가 있으면 함께 보여 준다', async () => {
    mockServer(rejected('OTHER', '학과 직인이 없습니다.'));
    renderRoutes('/onboarding', { auth: member('REJECTED') });

    expect(await screen.findByText('관리자 메모: 학과 직인이 없습니다.')).toBeInTheDocument();
  });

  it('다시 신청하기를 누르면 약관 확인을 거쳐 학교 선택부터 다시 시작한다', async () => {
    mockServer(rejected('UNREADABLE'));
    renderRoutes('/onboarding', { auth: member('REJECTED') });

    await userEvent.click(await screen.findByRole('button', { name: '다시 신청하기' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
  });

  it('다시 신청하려는데 약관 동의가 필요하면 동의 화면부터 보여 준다', async () => {
    vi.spyOn(api, 'get').mockImplementation(async (path) =>
      path === '/api/verifications/me'
        ? rejected('UNREADABLE')
        : path === '/api/consents/me'
          ? {
              allAgreed: false,
              items: [{ type: 'TERMS_OF_SERVICE', version: 'v2', agreed: false, agreedAt: null }],
            }
          : [],
    );
    renderRoutes('/onboarding', { auth: member('REJECTED') });

    await userEvent.click(await screen.findByRole('button', { name: '다시 신청하기' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: '약관에 동의해 주세요' }),
    ).toBeInTheDocument();
  });
});

describe('신청 전 회원', () => {
  it('현황을 묻지 않고 바로 약관·학교 선택 단계로 간다', async () => {
    const get = mockServer({ accountStatus: 'PENDING_VERIFICATION', current: null, request: null });
    renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });

    expect(
      await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/api/verifications/me', expect.anything());
  });
});

describe('신청한 학교의 색', () => {
  const school = (over: Partial<University>): University => ({
    id: 1,
    name: '샘플대학교 한울',
    shortName: '한울',
    primaryColor: '#C1272D',
    symbolUrl: null,
    ...over,
  });
  const screens = [
    {
      label: '심사 중',
      status: 'UNDER_REVIEW' as const,
      title: '심사 중이에요',
      me: { accountStatus: 'UNDER_REVIEW', current: null, request: request() } as MyVerification,
    },
    {
      label: '반려',
      status: 'REJECTED' as const,
      title: '인증이 반려되었어요',
      me: {
        accountStatus: 'REJECTED',
        request: request({ status: 'REJECTED', rejectReason: 'UNREADABLE' }),
      } as MyVerification,
    },
  ];

  describe.each(screens)('$label 화면', ({ status, title, me }) => {
    const open = (schools: University[] | ApiError) => {
      const get = mockServer(me, schools);
      renderRoutes('/onboarding', { auth: member(status) });
      return get;
    };

    it('학교 이름으로 검색한 결과에서 학교 번호가 같은 학교의 색을 쓴다', async () => {
      // 이름이 같은 다른 학교(번호 9)가 먼저 와도 신청한 학교(번호 1)의 색이어야 한다.
      const get = open([school({ id: 9, primaryColor: '#1D4ED8' }), school({})]);

      await screen.findByRole('heading', { level: 1, name: title });
      await waitFor(() => expect(screen.getByRole('banner')).toHaveClass('ub-jacket--school'));
      expect(screen.getByRole('banner').style.getPropertyValue('--school-primary')).toBe('#C1272D');
      expect(get).toHaveBeenCalledWith(
        '/api/universities',
        expect.objectContaining({ auth: false, query: { query: '샘플대학교 한울' } }),
      );
    });

    it.each([
      ['검색 결과에 없으면', [school({ id: 9 })]],
      ['검색 결과가 비어 있으면', []],
      ['조회가 실패하면', new ApiError(500, 'INTERNAL', '서버 오류')],
    ])('%s 남색 머리로 화면이 정상이다', async (_label, schools) => {
      const get = open(schools);

      await screen.findByRole('heading', { level: 1, name: title });
      await waitFor(() => expect(get).toHaveBeenCalledWith('/api/universities', expect.anything()));
      expect(screen.getByRole('banner')).not.toHaveClass('ub-jacket--school');
      expect(
        screen.getByRole('button', {
          name: status === 'UNDER_REVIEW' ? '결과 확인하기' : '다시 신청하기',
        }),
      ).toBeInTheDocument();
    });
  });

  it('신청 기록이 없으면 학교를 찾지 않는다', async () => {
    const get = mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: null });
    renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });

    await screen.findByRole('heading', { level: 1, name: '심사 중이에요' });

    expect(get).not.toHaveBeenCalledWith('/api/universities', expect.anything());
  });
  describe('심사 중 화면의 와펜과 문구', () => {
    const openReview = (schools: University[]) => {
      mockServer({ accountStatus: 'UNDER_REVIEW', current: null, request: request() }, schools);
      renderRoutes('/onboarding', { auth: member('UNDER_REVIEW') });
    };

    it('학교를 찾으면 약칭 첫 글자의 점선 와펜을 그림으로 알려 준다', async () => {
      openReview([school({})]);

      const patch = await screen.findByRole('img', { name: '아직 박음질하기 전인 한울 와펜' });
      expect(patch).toHaveClass('ub-patch--pending');
      expect(patch).toHaveTextContent(/^한$/);
      expect(patch).toHaveStyle({ color: '#C1272D' });
    });

    it('학교를 못 찾으면 학교 이름의 첫 글자 와펜을 남색으로 보여 준다', async () => {
      openReview([]);

      const patch = await screen.findByRole('img', {
        name: '아직 박음질하기 전인 샘플대학교 한울 와펜',
      });
      expect(patch).toHaveTextContent(/^샘$/);
      expect(patch).toHaveStyle({ color: '#14213d' });
    });

    it('승인되면 와펜이 완성된다는 문구와, 화면이 자동으로 바뀐다는 문구를 나눠 보여 준다', async () => {
      openReview([]);

      expect(await screen.findByText(/승인되면 와펜이 완성돼요\./)).toBeInTheDocument();
      expect(screen.getByText('결과가 나오면 이 화면이 자동으로 바뀌어요.')).toBeInTheDocument();
      expect(screen.getByText('24시간 안에')).toBeInTheDocument();
    });
  });

  it('반려 사유 상자는 위험색 모양이다', async () => {
    mockServer(screens[1]!.me);
    renderRoutes('/onboarding', { auth: member('REJECTED') });

    expect(await screen.findByRole('note')).toHaveClass('onb-notice', 'onb-notice--danger');
  });
});
