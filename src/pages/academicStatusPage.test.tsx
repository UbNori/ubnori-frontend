import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { putFile } from '@/features/onboarding/s3Upload';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';

vi.mock('@/features/onboarding/s3Upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/onboarding/s3Upload')>()),
  putFile: vi.fn(),
}));

const school = {
  id: 7,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#14213D',
  symbolUrl: null,
};
const current = { universityId: 7, universityName: school.name, academicStatus: 'ENROLLED' };
const request = (over: Record<string, unknown> = {}) => ({
  id: 3,
  type: 'INITIAL',
  status: 'APPROVED',
  ...current,
  submittedAt: '2026-11-07T03:00:00Z',
  reviewedAt: '2026-11-08T03:00:00Z',
  rejectReason: null,
  rejectMemo: null,
  ...over,
});
const me = (over: Record<string, unknown> = {}) => ({
  accountStatus: 'ACTIVE',
  current,
  request: request(),
  ...over,
});

/** 휴학으로 바꾸겠다고 신청해 심사를 기다리는 신청. */
const pendingChange = () =>
  request({ type: 'STATUS_CHANGE', status: 'SUBMITTED', academicStatus: 'ON_LEAVE' });

let server: { me: () => unknown; consented: boolean; apply: () => unknown };
const user = userEvent.setup({ applyAccept: false });

beforeEach(() => {
  server = { me: () => me(), consented: true, apply: () => me({ request: pendingChange() }) };
  let urls = 0;
  vi.mocked(putFile).mockReset();
  vi.mocked(putFile).mockResolvedValue(undefined);
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/verifications/me') return server.me();
    if (path === '/api/consents/me') return { allAgreed: server.consented, items: [] };
    if (path === '/api/universities') return [school];
    return [];
  });
  vi.spyOn(api, 'post').mockImplementation(async (path: string) => {
    if (path === '/api/verifications/upload-url') {
      urls += 1;
      return {
        uploadUrl: `https://s3.example/file-${urls}`,
        key: `verifications/1/key-${urls}.pdf`,
        expiresAt: '2026-11-07T00:05:00Z',
        headers: {},
      };
    }
    return server.apply();
  });
});

afterEach(() => vi.restoreAllMocks());

const open = () => renderRoutes('/me/academic-status', { auth: member('ACTIVE') });
const applyButton = () => screen.getByRole('button', { name: '변경 신청하기' });
const radio = (name: string) => screen.queryByRole('radio', { name });
const attach = () =>
  user.upload(
    document.querySelector<HTMLInputElement>('input[type="file"]')!,
    new File([new Uint8Array(1024)], '휴학증명서.pdf', { type: 'application/pdf' }),
  );
const applyCalls = () =>
  vi.mocked(api.post).mock.calls.filter(([path]) => path === '/api/verifications');
const ready = async (status = '휴학') => {
  await user.click(await screen.findByRole('radio', { name: status }));
  await attach();
  await waitFor(() => expect(applyButton()).toBeEnabled());
};

describe('학적 상태 바꾸기', () => {
  it('학교와 지금 상태를 보이고 다른 두 상태만 고를 수 있다', async () => {
    open();

    expect(await screen.findByRole('radio', { name: '휴학' })).toBeInTheDocument();
    expect(radio('졸업')).not.toBeNull();
    expect(radio('재학')).toBeNull();
    expect(screen.getByText(school.name)).toBeInTheDocument();
    expect(screen.getByText('지금 학적 상태: 재학 (학교는 바꿀 수 없어요)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /마이페이지/ })).toHaveAttribute('href', '/me');
  });

  it('상태를 고르고 증명서를 올려야 신청 버튼이 열린다', async () => {
    open();

    await screen.findByRole('radio', { name: '휴학' });
    expect(applyButton()).toBeDisabled();
    expect(screen.getByText('바꿀 상태를 골라 주세요.')).toBeInTheDocument();
    await attach();
    expect(applyButton()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: '휴학' }));
    expect(screen.getByText('휴학증명서')).toBeInTheDocument();
    await waitFor(() => expect(applyButton()).toBeEnabled());
  });

  it('신청하면 지금 학교·고른 상태·파일 키를 보내고 마이페이지로 간다', async () => {
    const router = open();
    await ready();

    await user.click(applyButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/me'));
    expect(applyCalls()).toEqual([
      [
        '/api/verifications',
        {
          universityId: 7,
          academicStatus: 'ON_LEAVE',
          documentKeys: ['verifications/1/key-1.pdf'],
        },
      ],
    ]);
    expect(await screen.findByText('변경 신청을 보냈어요.')).toBeInTheDocument();
  });

  it('신청 뒤 현황을 다시 받지 못해도 마이페이지에 심사 중이 보인다', async () => {
    let applied = false;
    server.me = () => {
      if (applied) throw new ApiError(500, 'INTERNAL_ERROR', '서버 오류');
      return me();
    };
    server.apply = () => {
      applied = true;
      return me({ request: pendingChange() });
    };
    open();
    await ready();

    await user.click(applyButton());

    expect(await screen.findByText('학적 상태 변경 심사 중')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '학적 상태 바꾸기' })).toBeNull();
  });

  it('올린 뒤 상태를 바꾸면 파일은 남고 마지막 상태로 신청한다', async () => {
    open();
    await ready();

    await user.click(screen.getByRole('radio', { name: '졸업' }));
    await user.click(applyButton());

    await waitFor(() => expect(applyCalls()).toHaveLength(1));
    expect(applyCalls()[0]![1]).toMatchObject({
      academicStatus: 'GRADUATED',
      documentKeys: ['verifications/1/key-1.pdf'],
    });
  });

  it('신청을 연달아 눌러도 한 번만 보낸다', async () => {
    server.apply = () => new Promise(() => {});
    open();
    await ready();

    await user.dblClick(applyButton());

    expect(applyCalls()).toHaveLength(1);
  });

  it('이미 심사 중이라고 하면 문장을 보이고 심사 중 안내로 바뀐다', async () => {
    let submitted = false;
    server.me = () =>
      submitted ? me({ request: request({ type: 'STATUS_CHANGE', status: 'SUBMITTED' }) }) : me();
    server.apply = () => {
      submitted = true;
      throw new ApiError(409, 'VERIFICATION_IN_REVIEW', '이미 심사 중인 신청이 있어요.');
    };
    open();
    await ready();

    await user.click(applyButton());

    expect(await screen.findByText('이미 심사 중인 신청이 있어요.')).toBeInTheDocument();
    expect(await screen.findByText('학적 상태 변경을 심사하고 있어요.')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('지금 상태와 같다고 하면 현황을 새로 받아 선택지를 고친다', async () => {
    let changed = false;
    server.me = () =>
      changed ? me({ current: { ...current, academicStatus: 'ON_LEAVE' } }) : me();
    server.apply = () => {
      changed = true;
      throw new ApiError(400, 'SAME_ACADEMIC_STATUS', '지금 학적 상태와 같습니다.');
    };
    open();
    await ready();

    await user.click(applyButton());

    expect(await screen.findByRole('radio', { name: '재학' })).toBeInTheDocument();
    expect(radio('휴학')).toBeNull();
    expect(applyButton()).toBeDisabled();
  });

  it('그 밖의 오류는 화면에 남기고 다시 신청할 수 있다', async () => {
    server.apply = () => {
      throw new ApiError(400, 'INVALID_DOCUMENT', '증명서 파일을 확인해 주세요.');
    };
    open();
    await ready();

    await user.click(applyButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('증명서 파일을 확인해 주세요.');
    expect(applyButton()).toBeEnabled();
  });

  it('대기 중에 들어오면 폼 대신 심사 중 안내와 마이페이지 링크를 보인다', async () => {
    server.me = () => me({ request: request({ type: 'STATUS_CHANGE', status: 'SUBMITTED' }) });
    open();

    expect(await screen.findByText('학적 상태 변경을 심사하고 있어요.')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('link', { name: '마이페이지로' })).toHaveAttribute('href', '/me');
  });

  it('current가 없으면 바꿀 수 없다고 안내한다', async () => {
    server.me = () => me({ current: null, request: null });
    open();

    expect(await screen.findByText('지금은 학적 상태를 바꿀 수 없어요.')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByRole('link', { name: '마이페이지로' })).toBeInTheDocument();
  });

  it('약관 동의가 필요하면 동의 화면을 먼저 보인다', async () => {
    server.consented = false;
    open();

    expect(
      await screen.findByRole('heading', { level: 1, name: '약관에 동의해 주세요' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('현황을 못 받으면 오류와 다시 시도를 보인다', async () => {
    let fail = true;
    server.me = () => {
      if (fail) throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청');
      return me();
    };
    open();

    const retry = await screen.findByRole('button', { name: '다시 시도' });
    fail = false;
    await user.click(retry);
    expect(await screen.findByRole('radio', { name: '휴학' })).toBeInTheDocument();
  });
});
