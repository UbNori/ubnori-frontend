import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import type {
  DocumentView,
  DuplicateOf,
  Paged,
  VerificationDetail,
  VerificationDocument,
  VerificationSummary,
} from './api';

const admin = { auth: member('ACTIVE'), role: 'ADMIN' as const };
const user = userEvent.setup();

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const summary = (over: Partial<VerificationSummary> = {}): VerificationSummary => ({
  id: 1,
  type: 'INITIAL',
  status: 'SUBMITTED',
  academicStatus: 'ENROLLED',
  universityId: 1,
  universityName: '샘플대학교 한울',
  applicantId: 10,
  applicantNickname: '윷꾼',
  submittedAt: '2026-11-07T03:00:00Z',
  ...over,
});

const page = (
  items: VerificationSummary[],
  over: Partial<Paged<VerificationSummary>> = {},
): Paged<VerificationSummary> => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: items.length > 0 ? 1 : 0,
  ...over,
});

const doc = (over: Partial<VerificationDocument> = {}): VerificationDocument => ({
  id: 100,
  contentType: 'application/pdf',
  uploadedAt: '2026-11-07T03:00:00Z',
  purged: false,
  duplicates: [],
  ...over,
});

const detail = (over: Partial<VerificationDetail> = {}): VerificationDetail => ({
  id: 7,
  type: 'INITIAL',
  status: 'SUBMITTED',
  academicStatus: 'ON_LEAVE',
  university: { id: 1, name: '샘플대학교 한울' },
  applicant: {
    id: 10,
    nickname: '윷꾼',
    email: 'yut@example.com',
    accountStatus: 'UNDER_REVIEW',
    academicStatus: null,
  },
  submittedAt: '2026-11-07T03:00:00Z',
  reviewedAt: null,
  reviewedBy: null,
  rejectReason: null,
  rejectMemo: null,
  documents: [doc()],
  ...over,
});

const dup = (over: Partial<DuplicateOf> = {}): DuplicateOf => ({
  requestId: 3,
  documentId: 30,
  applicantId: 99,
  applicantNickname: '다른회원',
  status: 'APPROVED',
  submittedAt: '2026-10-01T00:00:00Z',
  sameApplicant: false,
  ...over,
});

interface Server {
  list?: (query: Record<string, unknown>) => Paged<VerificationSummary> | ApiError;
  detail?: () => VerificationDetail | ApiError;
  view?: (documentId: string) => DocumentView | ApiError;
}

/** 관리자 API를 흉내 낸다(2단계 인증은 마친 상태). 경로로 목록·상세·열람 링크를 가른다. */
function mockServer(server: Server = {}) {
  return vi.spyOn(api, 'get').mockImplementation(async (path, options) => {
    const documentMatch = /^\/api\/admin\/verifications\/\d+\/documents\/(\d+)$/.exec(path);
    const detailMatch = /^\/api\/admin\/verifications\/\d+$/.test(path);
    let result: unknown;
    if (documentMatch) {
      result = (
        server.view ??
        (() => ({
          url: 'https://s3.example/doc',
          contentType: 'application/pdf',
          expiresAt: '2099-01-01T00:00:00Z',
        }))
      )(documentMatch[1]!);
    } else if (detailMatch) {
      result = (server.detail ?? (() => detail()))();
    } else if (path === '/api/admin/verifications') {
      result = (server.list ?? (() => page([summary()])))(options?.query ?? {});
    } else {
      result = [];
    }
    if (result instanceof ApiError) throw result;
    return result;
  });
}

const listCalls = (get: ReturnType<typeof mockServer>) =>
  get.mock.calls
    .filter(([path, o]) => path === '/api/admin/verifications' && o?.query?.size === 20)
    .map(([, o]) => o?.query);

describe('인증 심사 목록', () => {
  it('/admin은 심사 목록으로 가서 심사 대기 신청을 오래된 순으로 보여 준다', async () => {
    const get = mockServer({
      list: () =>
        page([
          summary({ id: 1, applicantNickname: '윷꾼', universityName: '샘플대학교 한울' }),
          summary({
            id: 2,
            applicantNickname: '말꾼',
            universityName: '샘플대학교 새빛',
            academicStatus: 'GRADUATED',
          }),
        ]),
    });
    const router = renderRoutes('/admin', admin);

    expect(await screen.findByRole('heading', { level: 1, name: '인증 심사' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/verifications');
    expect(await screen.findByText('윷꾼')).toBeInTheDocument();
    expect(screen.getByText('샘플대학교 새빛')).toBeInTheDocument();
    expect(screen.getByText('졸업')).toBeInTheDocument();
    expect(screen.getByText(/심사 대기 2건 · 오래된 신청부터/)).toBeInTheDocument();
    expect(listCalls(get)[0]).toEqual({ status: 'SUBMITTED', page: 0, size: 20 });
  });

  it('각 신청은 상세 화면으로 이어진다', async () => {
    mockServer();
    renderRoutes('/admin/verifications', admin);

    expect(await screen.findByRole('link', { name: /윷꾼/ })).toHaveAttribute(
      'href',
      '/admin/verifications/1',
    );
  });

  it('상태 탭을 누르면 그 상태로 다시 받아 오고 주소에 남긴다', async () => {
    const get = mockServer();
    const router = renderRoutes('/admin/verifications', admin);
    await screen.findByText('윷꾼');

    await user.click(screen.getByRole('button', { name: '반려' }));

    await waitFor(() => expect(router.state.location.search).toBe('?status=REJECTED'));
    await waitFor(() =>
      expect(listCalls(get).at(-1)).toEqual({ status: 'REJECTED', page: 0, size: 20 }),
    );
    expect(screen.getByRole('button', { name: '반려' })).toHaveAttribute('aria-current', 'page');
  });

  it('쪽을 넘기면 그 쪽을 받아 오고 주소에 남긴다(주소의 쪽은 1부터)', async () => {
    const get = mockServer({
      list: (q) => page([summary()], { page: Number(q.page), totalPages: 3, totalElements: 41 }),
    });
    const router = renderRoutes('/admin/verifications', admin);
    await screen.findByText('1 / 3쪽');
    expect(screen.getByRole('button', { name: '이전' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: '다음' }));

    expect(await screen.findByText('2 / 3쪽')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(listCalls(get).at(-1)).toEqual({ status: 'SUBMITTED', page: 1, size: 20 });
  });

  it('주소에 쪽이 있으면 새로고침해도 그 쪽을 연다', async () => {
    const get = mockServer({ list: () => page([summary()], { page: 2, totalPages: 3 }) });
    renderRoutes('/admin/verifications?status=APPROVED&page=3', admin);

    expect(await screen.findByText('3 / 3쪽')).toBeInTheDocument();
    expect(listCalls(get)[0]).toEqual({ status: 'APPROVED', page: 2, size: 20 });
  });

  it('알 수 없는 상태 값은 심사 대기로 본다', async () => {
    const get = mockServer();
    renderRoutes('/admin/verifications?status=HACK', admin);

    await screen.findByText('윷꾼');
    expect(listCalls(get)[0]).toMatchObject({ status: 'SUBMITTED' });
  });

  it('신청이 없으면 안내한다', async () => {
    mockServer({ list: () => page([]) });
    renderRoutes('/admin/verifications', admin);

    expect(await screen.findByText('심사 대기 중인 신청이 없어요.')).toBeInTheDocument();
  });

  it('불러오지 못하면 오류와 다시 시도를 보인다', async () => {
    let fail = true;
    mockServer({
      list: () =>
        fail ? new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.') : page([summary()]),
    });
    renderRoutes('/admin/verifications', admin);

    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
    fail = false;
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('윷꾼')).toBeInTheDocument();
  });
});

describe('인증 신청 상세', () => {
  it('신청 정보와 증명서 목록을 보여 주고, 열기 전에는 열람 링크를 받지 않는다', async () => {
    const get = mockServer();
    renderRoutes('/admin/verifications/7', admin);

    expect(
      await screen.findByRole('heading', { level: 1, name: '인증 신청 #7' }),
    ).toBeInTheDocument();
    expect(screen.getByText('yut@example.com')).toBeInTheDocument();
    expect(screen.getByText('휴학')).toBeInTheDocument();
    expect(screen.getByText('심사 중')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /증명서 1 · PDF/ })).toBeInTheDocument();
    expect(screen.getByText(/열 때마다 누가 언제 열었는지 기록이 남아요/)).toBeInTheDocument();
    expect(get.mock.calls.some(([p]) => String(p).includes('/documents/'))).toBe(false);
  });

  it('없는 신청이면 찾을 수 없다고 안내한다', async () => {
    mockServer({ detail: () => new ApiError(404, 'NOT_FOUND', '없습니다.') });
    renderRoutes('/admin/verifications/999', admin);

    expect(
      await screen.findByRole('heading', { name: '신청을 찾을 수 없어요' }),
    ).toBeInTheDocument();
  });

  it('주소의 번호가 숫자가 아니면 서버에 묻지 않고 찾을 수 없다고 한다', async () => {
    const get = mockServer();
    renderRoutes('/admin/verifications/abc', admin);

    expect(
      await screen.findByRole('heading', { name: '신청을 찾을 수 없어요' }),
    ).toBeInTheDocument();
    expect(get.mock.calls.some(([p]) => String(p).startsWith('/api/admin/verifications/'))).toBe(
      false,
    );
  });

  it('신청자 계정이 심사 중이 아니면 처리하기 어렵다고 경고한다', async () => {
    mockServer({
      detail: () =>
        detail({
          applicant: {
            id: 10,
            nickname: '윷꾼',
            email: 'a@b.c',
            accountStatus: 'SUSPENDED',
            academicStatus: null,
          },
        }),
    });
    renderRoutes('/admin/verifications/7', admin);

    expect(await screen.findByText(/심사 중 상태가 아니에요/)).toBeInTheDocument();
  });
});

describe('증명서 뷰어', () => {
  it('PDF는 열기를 누를 때 링크를 받아 브라우저 PDF 뷰어(iframe)로 보여 준다', async () => {
    const get = mockServer();
    renderRoutes('/admin/verifications/7', admin);

    await user.click(await screen.findByRole('button', { name: '증명서 열기' }));

    const frame = await screen.findByTitle('증명서 PDF');
    expect(frame).toHaveAttribute('src', 'https://s3.example/doc');
    expect(get).toHaveBeenCalledWith('/api/admin/verifications/7/documents/100');
  });

  it('증명서를 바꿔 선택하면 그 증명서만 새로 연다', async () => {
    const get = mockServer({
      detail: () =>
        detail({ documents: [doc({ id: 100 }), doc({ id: 101, contentType: 'image/png' })] }),
      view: (id) => ({
        url: `https://s3.example/${id}`,
        contentType: id === '101' ? 'image/png' : 'application/pdf',
        expiresAt: '2099-01-01T00:00:00Z',
      }),
    });
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: /증명서 2 · 이미지/ }));

    await user.click(screen.getByRole('button', { name: '증명서 열기' }));

    expect(await screen.findByRole('img', { name: '증명서 이미지' })).toHaveAttribute(
      'src',
      'https://s3.example/101',
    );
    const documentCalls = get.mock.calls.filter(([p]) => String(p).includes('/documents/'));
    expect(documentCalls).toHaveLength(1);
  });

  describe('이미지', () => {
    async function openImage() {
      mockServer({
        detail: () => detail({ documents: [doc({ contentType: 'image/jpeg' })] }),
        view: () => ({
          url: 'https://s3.example/img',
          contentType: 'image/jpeg',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
      });
      renderRoutes('/admin/verifications/7', admin);
      await user.click(await screen.findByRole('button', { name: '증명서 열기' }));
      return screen.findByRole('img', { name: '증명서 이미지' });
    }

    // 열기 전 안내만 점선 상자다. 열린 뒤의 도구줄과 그림 칸이 점선 상자 안에 들어가면 안 된다.
    it('열기 전 안내만 점선 상자 클래스를 갖고, 연 뒤에는 없다', async () => {
      mockServer({
        detail: () => detail({ documents: [doc({ contentType: 'image/jpeg' })] }),
        view: () => ({
          url: 'https://s3.example/img',
          contentType: 'image/jpeg',
          expiresAt: '2099-01-01T00:00:00Z',
        }),
      });
      renderRoutes('/admin/verifications/7', admin);
      const open = await screen.findByRole('button', { name: '증명서 열기' });
      expect(open.parentElement).toHaveClass('adm-viewer__closed');

      await user.click(open);
      await screen.findByRole('img', { name: '증명서 이미지' });

      expect(document.querySelector('.adm-viewer__closed')).toBeNull();
    });

    it('확대·축소한다(양 끝에서는 막힌다)', async () => {
      await openImage();
      expect(screen.getByText('100%')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '확대' }));
      expect(screen.getByText('150%')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '확대' }));
      await user.click(screen.getByRole('button', { name: '확대' }));
      expect(screen.getByText('300%')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '확대' })).toBeDisabled();

      for (let i = 0; i < 5; i += 1) await user.click(screen.getByRole('button', { name: '축소' }));
      expect(screen.getByText('50%')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '축소' })).toBeDisabled();
    });

    it('90도씩 돌리고, 원래대로를 누르면 크기와 방향이 돌아온다', async () => {
      const img = await openImage();
      expect(img.style.transform).toContain('rotate(0deg)');

      await user.click(screen.getByRole('button', { name: '오른쪽으로 회전' }));
      expect(img.style.transform).toContain('rotate(90deg)');
      await user.click(screen.getByRole('button', { name: '오른쪽으로 회전' }));
      expect(img.style.transform).toContain('rotate(180deg)');
      await user.click(screen.getByRole('button', { name: '확대' }));

      await user.click(screen.getByRole('button', { name: '원래대로' }));
      expect(img.style.transform).toContain('rotate(0deg)');
      expect(screen.getByText('100%')).toBeInTheDocument();
    });
  });

  it('열람 링크의 유효 시간이 지나면 거두고 다시 열라고 안내한다', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    mockServer({
      view: () => ({ url: 'https://s3.example/doc', contentType: 'application/pdf', expiresAt }),
    });
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: '증명서 열기' }));
    await screen.findByTitle('증명서 PDF');

    await vi.advanceTimersByTimeAsync(5 * 60_000 + 1000);

    await waitFor(() => expect(screen.queryByTitle('증명서 PDF')).not.toBeInTheDocument());
    expect(screen.getByText(/유효 시간\(5분\)이 지났어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 열기' })).toBeInTheDocument();
  });

  it('파기된 증명서는 열 수 없고 안내한다', async () => {
    mockServer({ detail: () => detail({ documents: [doc({ purged: true })] }) });
    renderRoutes('/admin/verifications/7', admin);

    expect(await screen.findByText(/보관 기간이 지나 파기된 증명서예요/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '증명서 열기' })).not.toBeInTheDocument();
  });

  it('서버가 이미 파기했다고 하면(410) 안내하고 상세를 다시 받는다', async () => {
    let purged = false;
    const get = mockServer({
      detail: () => detail({ documents: [doc({ purged })] }),
      view: () => {
        purged = true;
        return new ApiError(410, 'DOCUMENT_PURGED', '보관 기간이 지나 파기된 증명서입니다.');
      },
    });
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: '증명서 열기' }));

    expect(await screen.findByText(/보관 기간이 지나 파기된 증명서예요/)).toBeInTheDocument();
    const detailCalls = get.mock.calls.filter(([p]) => p === '/api/admin/verifications/7');
    expect(detailCalls.length).toBeGreaterThanOrEqual(2);
  });

  it('열람 링크를 받지 못하면 오류를 보이고 다시 열 수 있다', async () => {
    let fail = true;
    mockServer({
      view: () =>
        fail
          ? new ApiError(503, 'STORAGE_UNAVAILABLE', '파일 저장소에 연결할 수 없습니다.')
          : {
              url: 'https://s3.example/doc',
              contentType: 'application/pdf',
              expiresAt: '2099-01-01T00:00:00Z',
            },
    });
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: '증명서 열기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('파일 저장소에 연결할 수 없습니다.');
    fail = false;
    await user.click(screen.getByRole('button', { name: '증명서 열기' }));
    expect(await screen.findByTitle('증명서 PDF')).toBeInTheDocument();
  });
});

describe('중복 증명서 경고', () => {
  it('다른 회원이 같은 파일을 올렸다면 눈에 띄게 경고하고 그 신청으로 이어 준다', async () => {
    mockServer({ detail: () => detail({ documents: [doc({ duplicates: [dup()] })] }) });
    renderRoutes('/admin/verifications/7', admin);

    expect(
      await screen.findByText('다른 회원 1명이 같은 파일을 올린 적이 있어요'),
    ).toBeInTheDocument();
    expect(screen.getByText(/경고일 뿐이라 승인·반려는 그대로 할 수 있어요/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /다른 회원 다른회원 · 신청 #3/ })).toHaveAttribute(
      'href',
      '/admin/verifications/3',
    );
    expect(screen.getByText(/중복 1건 \(다른 회원\)/)).toBeInTheDocument();
  });

  it('같은 회원이 다시 올린 것은 덜 위험한 안내로 보여 준다', async () => {
    mockServer({
      detail: () =>
        detail({
          documents: [doc({ duplicates: [dup({ sameApplicant: true, applicantId: 10 })] })],
        }),
    });
    renderRoutes('/admin/verifications/7', admin);

    expect(await screen.findByText('이 회원이 같은 파일을 다시 올렸어요')).toBeInTheDocument();
    expect(screen.queryByText(/다른 회원 1명이/)).not.toBeInTheDocument();
  });

  it('중복이 없으면 경고를 보이지 않는다', async () => {
    mockServer();
    renderRoutes('/admin/verifications/7', admin);
    await screen.findByRole('heading', { name: '인증 신청 #7' });

    expect(screen.queryByText(/같은 파일/)).not.toBeInTheDocument();
  });
});

describe('승인', () => {
  it('확인한 뒤 승인하면 서버에 보내고 처리 결과를 화면에 반영한다', async () => {
    mockServer();
    const post = vi
      .spyOn(api, 'post')
      .mockResolvedValue(
        detail({ status: 'APPROVED', reviewedAt: '2026-11-08T01:00:00Z', reviewedBy: '관리자1' }),
      );
    renderRoutes('/admin/verifications/7', admin);

    await user.click(await screen.findByRole('button', { name: '승인' }));
    const dialog = await screen.findByRole('dialog', { name: '승인할까요?' });
    expect(within(dialog).getByText(/바로 게임을 이용할 수 있고/)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: '승인하기' }));

    expect(post).toHaveBeenCalledWith('/api/admin/verifications/7/approve');
    expect(await screen.findByText(/승인 · 관리자1/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '승인' })).not.toBeInTheDocument();
  });

  it('다른 회원이 같은 파일을 올린 기록이 있으면 승인 대화상자에서 한 번 더 알린다', async () => {
    mockServer({ detail: () => detail({ documents: [doc({ duplicates: [dup()] })] }) });
    renderRoutes('/admin/verifications/7', admin);

    await user.click(await screen.findByRole('button', { name: '승인' }));

    expect(
      await screen.findByText('다른 회원이 같은 파일을 올린 기록이 있어요. 확인하셨나요?'),
    ).toBeInTheDocument();
  });

  it('취소하면 서버에 보내지 않는다', async () => {
    mockServer();
    const post = vi.spyOn(api, 'post');
    renderRoutes('/admin/verifications/7', admin);

    await user.click(await screen.findByRole('button', { name: '승인' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '취소' }),
    );

    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('다른 관리자가 먼저 처리했으면(409) 알리고 최신 상태로 바꾼다', async () => {
    let processed = false;
    const get = mockServer({
      detail: () =>
        processed
          ? detail({
              status: 'REJECTED',
              reviewedBy: '관리자2',
              reviewedAt: '2026-11-08T01:00:00Z',
              rejectReason: 'UNREADABLE',
            })
          : detail(),
    });
    vi.spyOn(api, 'post').mockImplementation(async () => {
      processed = true;
      throw new ApiError(409, 'VERIFICATION_ALREADY_REVIEWED', '이미 처리된 신청입니다.');
    });
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: '승인' }));

    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '승인하기' }),
    );

    expect(await screen.findByText('이미 처리된 신청입니다.')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(/반려 · 관리자2/)).toBeInTheDocument();
    expect(
      get.mock.calls.filter(([p]) => p === '/api/admin/verifications/7').length,
    ).toBeGreaterThanOrEqual(2);
  });

  it('그 밖의 오류는 대화상자에 보이고 다시 누를 수 있다', async () => {
    mockServer();
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(503, 'UNKNOWN_ERROR', '서버에 문제가 생겼습니다.'),
    );
    renderRoutes('/admin/verifications/7', admin);
    await user.click(await screen.findByRole('button', { name: '승인' }));

    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: '승인하기' }),
    );

    expect(await within(await screen.findByRole('dialog')).findByRole('alert')).toHaveTextContent(
      '서버에 문제가 생겼습니다.',
    );
    expect(
      within(screen.getByRole('dialog')).getByRole('button', { name: '승인하기' }),
    ).toBeEnabled();
  });
});

describe('반려', () => {
  const openReject = async () => {
    await user.click(await screen.findByRole('button', { name: '반려' }));
    return screen.findByRole('dialog', { name: '반려할까요?' });
  };

  it('사유를 고르지 않으면 서버에 보내지 않고 안내한다', async () => {
    mockServer();
    const post = vi.spyOn(api, 'post');
    renderRoutes('/admin/verifications/7', admin);
    const dialog = await openReject();

    await user.click(within(dialog).getByRole('button', { name: '반려하기' }));

    expect(within(dialog).getByText('반려 사유를 골라 주세요.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('기타는 설명이 필수라 비어 있으면 보내지 않는다', async () => {
    mockServer();
    const post = vi.spyOn(api, 'post');
    renderRoutes('/admin/verifications/7', admin);
    const dialog = await openReject();

    await user.click(within(dialog).getByLabelText('기타 (설명 필수)'));
    await user.click(within(dialog).getByRole('button', { name: '반려하기' }));

    expect(within(dialog).getByLabelText(/설명 \(회원에게 보여요\)/)).toHaveAccessibleDescription(
      expect.stringContaining('기타일 때는 설명을 적어 주세요.'),
    );
    expect(post).not.toHaveBeenCalled();
  });

  it('사유와 설명을 보내고, 처리 결과(사유)를 화면에 반영한다', async () => {
    mockServer();
    const post = vi.spyOn(api, 'post').mockResolvedValue(
      detail({
        status: 'REJECTED',
        reviewedAt: '2026-11-08T01:00:00Z',
        reviewedBy: '관리자1',
        rejectReason: 'WRONG_DOCUMENT_TYPE',
        rejectMemo: '성적증명서입니다.',
      }),
    );
    renderRoutes('/admin/verifications/7', admin);
    const dialog = await openReject();

    await user.click(within(dialog).getByLabelText('서류 종류 오류'));
    await user.type(
      within(dialog).getByLabelText(/설명 \(회원에게 보여요\)/),
      '  성적증명서입니다.  ',
    );
    await user.click(within(dialog).getByRole('button', { name: '반려하기' }));

    expect(post).toHaveBeenCalledWith('/api/admin/verifications/7/reject', {
      reason: 'WRONG_DOCUMENT_TYPE',
      memo: '성적증명서입니다.',
    });
    expect(await screen.findByText(/반려 사유: 서류 종류 오류/)).toBeInTheDocument();
    expect(screen.getByText('설명: 성적증명서입니다.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '반려' })).not.toBeInTheDocument();
  });

  it('서버가 메모를 거절하면(필드 오류) 설명 칸에 보인다', async () => {
    mockServer();
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', [
        { field: 'memo', reason: '설명은 500자 이하여야 합니다.' },
      ]),
    );
    renderRoutes('/admin/verifications/7', admin);
    const dialog = await openReject();
    await user.click(within(dialog).getByLabelText('판독 불가'));

    await user.click(within(dialog).getByRole('button', { name: '반려하기' }));

    expect(await within(dialog).findByText('설명은 500자 이하여야 합니다.')).toBeInTheDocument();
  });
});

describe('이미 처리된 신청', () => {
  it('반려 사유가 기타이면 "(설명 필수)" 같은 입력 안내 없이 사유만 보여 준다', async () => {
    mockServer({
      detail: () =>
        detail({
          status: 'REJECTED',
          reviewedAt: '2026-11-08T01:00:00Z',
          reviewedBy: '관리자1',
          rejectReason: 'OTHER',
          rejectMemo: '직인이 없습니다.',
        }),
    });
    renderRoutes('/admin/verifications/7', admin);

    expect(await screen.findByText(/반려 사유: 기타 —/)).toBeInTheDocument();
    expect(screen.queryByText(/설명 필수\)/)).not.toBeInTheDocument();
  });

  it('승인·반려 단추 없이 결과만 보여 준다', async () => {
    mockServer({
      detail: () =>
        detail({
          status: 'REJECTED',
          reviewedAt: '2026-11-08T01:00:00Z',
          reviewedBy: '관리자1',
          rejectReason: 'ISSUE_DATE_EXPIRED',
        }),
    });
    renderRoutes('/admin/verifications/7', admin);

    expect(await screen.findByText(/반려 · 관리자1/)).toBeInTheDocument();
    expect(screen.getByText(/발급일 만료/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '승인' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '반려' })).not.toBeInTheDocument();
  });
});

// 심사 상세는 학적 인증 화면의 CSS 클래스(`onb-*`)를 빌려 쓰지 않는다. 학적 인증 모양을 바꿀 때 관리자 화면이 따라 바뀌면 안 된다.
describe('관리자 상세의 자체 클래스', () => {
  const usesOnboardingClass = () => document.querySelector('[class*="onb-"]') !== null;

  it('심사 대기 신청에는 학적 인증 클래스가 없고, 신청 정보는 adm-summary다', async () => {
    mockServer();
    renderRoutes('/admin/verifications/7', admin);

    await screen.findByRole('heading', { level: 1, name: '인증 신청 #7' });
    expect(usesOnboardingClass()).toBe(false);
    expect(document.querySelector('dl')).toHaveClass('adm-summary');
  });

  it('처리된 신청의 결과 상자는 adm-result, 설명은 adm-memo이고 학적 인증 클래스가 없다', async () => {
    mockServer({
      detail: () =>
        detail({
          status: 'REJECTED',
          reviewedAt: '2026-11-08T01:00:00Z',
          reviewedBy: '관리자1',
          rejectReason: 'OTHER',
          rejectMemo: '직인이 없습니다.',
        }),
    });
    renderRoutes('/admin/verifications/7', admin);

    const result = await screen.findByRole('note');
    expect(result).toHaveClass('adm-result');
    expect(screen.getByText(/설명: 직인이 없습니다/)).toHaveClass('adm-memo');
    expect(usesOnboardingClass()).toBe(false);
  });
});

describe('학적 상태 변경 신청', () => {
  /** 재학 중인 회원이 휴학으로 바꾸겠다고 올린 신청. */
  const change = (
    over: Partial<VerificationDetail> = {},
    accountStatus: 'ACTIVE' | 'SUSPENDED' = 'ACTIVE',
  ) =>
    detail({
      type: 'STATUS_CHANGE',
      academicStatus: 'ON_LEAVE',
      applicant: {
        id: 10,
        nickname: '윷꾼',
        email: 'yut@example.com',
        accountStatus,
        academicStatus: 'ENROLLED',
      },
      ...over,
    });
  const openDetail = async (data: VerificationDetail) => {
    mockServer({ detail: () => data });
    renderRoutes('/admin/verifications/7', admin);
    await screen.findByRole('heading', { level: 1, name: '인증 신청 #7' });
  };
  const value = (term: string) => screen.getByText(term, { selector: 'dt' }).nextElementSibling;

  it('목록은 최초와 변경을 구분한다', async () => {
    mockServer({
      list: () =>
        page([
          summary({ id: 1, applicantNickname: '첫신청' }),
          summary({ id: 2, applicantNickname: '바꾼이', type: 'STATUS_CHANGE' }),
        ]),
    });
    renderRoutes('/admin/verifications', admin);

    expect(await screen.findByRole('link', { name: /첫신청/ })).toHaveTextContent('최초');
    expect(screen.getByRole('link', { name: /바꾼이/ })).toHaveTextContent('변경');
  });

  it('대기 중인 변경 신청의 상세는 신청 종류와 재학 → 휴학을 보인다', async () => {
    await openDetail(change());

    expect(value('신청 종류')).toHaveTextContent('변경');
    expect(value('학적 상태')).toHaveTextContent('재학 → 휴학');
  });

  it('처리가 끝난 변경 신청은 화살표 없이 신청한 상태만 보인다', async () => {
    await openDetail(
      change({
        status: 'APPROVED',
        reviewedAt: '2026-11-08T03:00:00Z',
        reviewedBy: '관리자',
      }),
    );

    expect(value('학적 상태')).toHaveTextContent(/^휴학$/);
  });

  it('ACTIVE인 회원의 변경 신청에는 경고가 없다', async () => {
    await openDetail(change());

    expect(screen.queryByText(/승인·반려할 수 없을 수 있어요/)).toBeNull();
  });

  it('정지된 회원의 변경 신청은 경고한다', async () => {
    await openDetail(change({}, 'SUSPENDED'));

    expect(
      screen.getByText(/신청자의 계정이 활성 상태가 아니에요.*승인·반려할 수 없을 수 있어요/),
    ).toBeInTheDocument();
  });

  it('변경 승인 확인 문구는 상태가 바뀐다고 알린다', async () => {
    await openDetail(change());

    await user.click(screen.getByRole('button', { name: '승인' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(
      '윷꾼님의 학적 상태를 재학에서 휴학으로 바꿔요. 학교와 계정 상태는 그대로예요.',
    );
    expect(dialog).not.toHaveTextContent('확정돼요');
  });
});
