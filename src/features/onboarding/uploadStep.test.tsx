import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { University } from '@/features/university/api';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import { putFile } from './s3Upload';

vi.mock('./s3Upload', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./s3Upload')>()),
  putFile: vi.fn(),
}));

const school: University = {
  id: 7,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#14213D',
  symbolUrl: null,
};

const user = userEvent.setup({ applyAccept: false });
const pdf = (name = '재학증명서.pdf', size = 2048) =>
  new File([new Uint8Array(size)], name, { type: 'application/pdf' });

let urlCount = 0;
let consentAgreed = true;

beforeEach(() => {
  urlCount = 0;
  consentAgreed = true;
  vi.mocked(putFile).mockReset();
  vi.mocked(putFile).mockResolvedValue(undefined);
  vi.spyOn(api, 'get').mockImplementation(async (path) =>
    path === '/api/consents/me'
      ? { allAgreed: consentAgreed, items: [] }
      : path === '/api/universities'
        ? [school]
        : [],
  );
  vi.spyOn(api, 'post').mockImplementation(async (path: string, body?: unknown) => {
    if (path === '/api/verifications/upload-url') {
      urlCount += 1;
      return {
        uploadUrl: `https://s3.example/file-${urlCount}`,
        key: `verifications/1/key-${urlCount}.pdf`,
        expiresAt: '2026-11-07T00:05:00Z',
        headers: { 'Content-Type': (body as { contentType: string }).contentType },
      };
    }
    return { accountStatus: 'UNDER_REVIEW' };
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** 약관 동의를 마친 인증 전 회원이 학교(한울)와 재학을 골라 증명서 단계까지 간다. */
async function openUploadStep() {
  renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });
  await user.click(await screen.findByLabelText(/샘플대학교 한울/));
  await user.click(screen.getByLabelText('재학'));
  await user.click(screen.getByRole('button', { name: '다음: 증명서 올리기' }));
  await screen.findByRole('heading', { level: 1, name: '증명서를 올려 주세요' });
}

const fileInput = () => document.querySelector<HTMLInputElement>('input[type="file"]')!;
const applyButton = () => screen.getByRole('button', { name: '인증 신청하기' });
const postedPaths = () => vi.mocked(api.post).mock.calls.map(([path]) => path);

describe('증명서 올리기', () => {
  it('머리에 제목과 4단계 중 3단계가 있고, 고른 학교 색이다', async () => {
    await openUploadStep();
    const banner = screen.getByRole('banner');

    expect(
      within(banner).getByRole('heading', { level: 1, name: '증명서를 올려 주세요' }),
    ).toBeInTheDocument();
    expect(within(banner).getByRole('list', { name: '4단계 중 3단계' })).toBeInTheDocument();
    expect(banner).toHaveClass('ub-jacket--school');
    expect(banner.style.getPropertyValue('--school-primary')).toBe('#14213D');
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('고른 학교와 서류를 안내하고, 파일이 없으면 신청할 수 없다', async () => {
    await openUploadStep();

    // 개인정보 안내는 노란 주의 상자다(기본 안내 상자는 관리자 화면도 쓴다).
    expect(screen.getByRole('note')).toHaveClass('onb-notice', 'onb-notice--warning');

    expect(screen.getByText('샘플대학교 한울')).toBeInTheDocument();
    expect(screen.getByText('재학증명서')).toBeInTheDocument();
    expect(screen.getByText(/주민등록번호 뒷자리/)).toBeInTheDocument();
    expect(applyButton()).toBeDisabled();
    expect(screen.getByText('증명서를 한 개 이상 올리면 신청할 수 있어요.')).toBeInTheDocument();
  });

  it('파일을 고르면 종류·크기로 업로드 URL을 받아 서버가 알려 준 헤더 그대로 S3에 올린다', async () => {
    await openUploadStep();

    await user.upload(fileInput(), pdf('재학증명서.pdf', 2048));

    expect(await screen.findByText('올리기 완료')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledWith(
      '/api/verifications/upload-url',
      { contentType: 'application/pdf', sizeBytes: 2048 },
      expect.anything(),
    );
    expect(putFile).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://s3.example/file-1',
        headers: { 'Content-Type': 'application/pdf' },
      }),
    );
    expect(applyButton()).toBeEnabled();
  });

  it('올리는 동안 진행률을 보이고 신청 버튼을 막는다', async () => {
    let finish!: () => void;
    vi.mocked(putFile).mockImplementation(
      ({ onProgress }) =>
        new Promise<void>((resolve) => {
          onProgress(40);
          finish = resolve;
        }),
    );
    await openUploadStep();

    await user.upload(fileInput(), pdf());

    expect(await screen.findByText('올리는 중 40%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: '재학증명서.pdf 업로드 진행률' })).toHaveValue(
      40,
    );
    expect(applyButton()).toBeDisabled();
    expect(screen.getByText(/파일을 올리는 중이에요/)).toBeInTheDocument();

    finish();
    expect(await screen.findByText('올리기 완료')).toBeInTheDocument();
  });

  it('허용하지 않는 종류와 큰 파일은 서버에 묻지 않고 사유를 알려 준다', async () => {
    await openUploadStep();

    await user.upload(fileInput(), [
      new File(['x'], '사진.gif', { type: 'image/gif' }),
      new File([new Uint8Array(11 * 1024 * 1024)], '큰파일.pdf', { type: 'application/pdf' }),
    ]);

    expect(await screen.findByText(/"사진.gif": PDF, JPG, PNG 파일만/)).toBeInTheDocument();
    expect(screen.getByText(/"큰파일.pdf": 파일이 너무 커요/)).toBeInTheDocument();
    expect(postedPaths()).not.toContain('/api/verifications/upload-url');
    expect(screen.queryByRole('list', { name: '올린 파일' })).not.toBeInTheDocument();
  });

  it('네 번째 파일은 올리지 않고 안내한다', async () => {
    await openUploadStep();

    await user.upload(fileInput(), [pdf('1.pdf'), pdf('2.pdf'), pdf('3.pdf'), pdf('4.pdf')]);

    expect(await screen.findByText(/최대 3개까지.*"4.pdf"/)).toBeInTheDocument();
    expect(
      screen.getAllByRole('listitem').filter((li) => li.className === 'onb-file'),
    ).toHaveLength(3);
    expect(urlCount).toBe(3);
  });

  it('올리기에 실패하면 이유와 다시 시도 버튼을 보이고, 다시 시도하면 새 URL로 올린다', async () => {
    const { UploadError } = await import('./s3Upload');
    vi.mocked(putFile).mockRejectedValueOnce(new UploadError(403, 'forbidden'));
    await openUploadStep();

    await user.upload(fileInput(), pdf());

    expect(
      await screen.findByText('업로드 시간이 지났어요. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(applyButton()).toBeDisabled();
    expect(screen.getByText(/올리지 못한 파일을 다시 시도하거나 삭제/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByText('올리기 완료')).toBeInTheDocument();
    expect(urlCount).toBe(2);
    expect(putFile).toHaveBeenLastCalledWith(
      expect.objectContaining({ url: 'https://s3.example/file-2' }),
    );
    expect(applyButton()).toBeEnabled();
  });

  it('업로드 URL을 받지 못해도 같은 방식으로 다시 시도할 수 있다', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(503, 'STORAGE_UNAVAILABLE', '파일 저장소에 연결할 수 없습니다.'),
    );
    await openUploadStep();

    await user.upload(fileInput(), pdf());

    expect(await screen.findByText('파일 저장소에 연결할 수 없습니다.')).toBeInTheDocument();
    expect(putFile).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('올리기 완료')).toBeInTheDocument();
  });

  it('올리는 중에 지우면 업로드를 중단하고 목록에서 뺀다', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(putFile).mockImplementation(({ signal: s }) => {
      signal = s;
      return new Promise<void>(() => {});
    });
    await openUploadStep();
    await user.upload(fileInput(), pdf());
    await screen.findByText('올리는 중 0%');

    await user.click(screen.getByRole('button', { name: '재학증명서.pdf 올리기 취소' }));

    expect(signal?.aborted).toBe(true);
    expect(screen.queryByText('재학증명서.pdf')).not.toBeInTheDocument();
    expect(screen.queryByText(/올리지 못한 파일/)).not.toBeInTheDocument();
  });

  it('올린 파일의 키들로 신청하고, 성공하면 로그인 상태를 심사 중으로 바꾼다', async () => {
    const set = vi.spyOn(api.session, 'set');
    api.session.set(member('PENDING_VERIFICATION'));
    set.mockClear();
    await openUploadStep();
    await user.upload(fileInput(), [pdf('1.pdf'), pdf('2.pdf')]);
    await waitFor(() => expect(screen.getAllByText('올리기 완료')).toHaveLength(2));

    await user.click(applyButton());

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/api/verifications', {
        universityId: 7,
        academicStatus: 'ENROLLED',
        documentKeys: ['verifications/1/key-1.pdf', 'verifications/1/key-2.pdf'],
      }),
    );
    await waitFor(() =>
      expect(set).toHaveBeenCalledWith(expect.objectContaining({ accountStatus: 'UNDER_REVIEW' })),
    );
    api.session.clear();
  });

  it('지운 파일은 신청에 넣지 않는다', async () => {
    await openUploadStep();
    await user.upload(fileInput(), [pdf('1.pdf'), pdf('2.pdf')]);
    await waitFor(() => expect(screen.getAllByText('올리기 완료')).toHaveLength(2));

    await user.click(screen.getByRole('button', { name: '1.pdf 삭제' }));
    await user.click(applyButton());

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/api/verifications',
        expect.objectContaining({ documentKeys: ['verifications/1/key-2.pdf'] }),
      ),
    );
  });

  it('서버가 파일을 거절하면 사유를 보여 주고 다시 신청할 수 있다', async () => {
    await openUploadStep();
    await user.upload(fileInput(), pdf());
    await screen.findByText('올리기 완료');
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(400, 'INVALID_DOCUMENT', '이미 다른 신청에 쓴 파일입니다. 새로 올려 주세요.'),
    );

    await user.click(applyButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('이미 다른 신청에 쓴 파일입니다');
    expect(applyButton()).toBeEnabled();
  });

  it('약관 버전이 올라 동의가 필요해지면 약관 동의 화면으로 돌려보낸다', async () => {
    await openUploadStep();
    await user.upload(fileInput(), pdf());
    await screen.findByText('올리기 완료');
    vi.mocked(api.post).mockRejectedValueOnce(
      new ApiError(428, 'CONSENT_REQUIRED', '필수 약관에 동의해 주세요.'),
    );
    consentAgreed = false;
    vi.mocked(api.get).mockImplementation(async (path) =>
      path === '/api/consents/me'
        ? {
            allAgreed: false,
            items: [{ type: 'TERMS_OF_SERVICE', version: 'v2', agreed: false, agreedAt: null }],
          }
        : [school],
    );

    await user.click(applyButton());

    expect(
      await screen.findByRole('heading', { level: 1, name: '약관에 동의해 주세요' }),
    ).toBeInTheDocument();
  });

  it('이전을 누르면 고른 학교·학적 상태가 그대로인 선택 화면으로 돌아간다', async () => {
    await openUploadStep();

    await user.click(screen.getByRole('button', { name: '이전' }));

    expect(await screen.findByLabelText(/샘플대학교 한울/)).toBeChecked();
    expect(screen.getByLabelText('재학')).toBeChecked();
  });
});
