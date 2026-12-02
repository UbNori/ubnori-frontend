import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, type AccountStatus } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';
import type { ConsentStatus } from './api';

const VERSION = '2026-11-06';

const items = (agreed: boolean): ConsentStatus['items'] => [
  { type: 'TERMS_OF_SERVICE', version: VERSION, agreed, agreedAt: null },
  { type: 'PRIVACY_POLICY', version: VERSION, agreed, agreedAt: null },
  { type: 'DOCUMENT_COLLECTION', version: VERSION, agreed, agreedAt: null },
];
const status = (agreed: boolean): ConsentStatus => ({ allAgreed: agreed, items: items(agreed) });

afterEach(() => {
  vi.restoreAllMocks();
});

function openOnboarding(
  consents: ConsentStatus,
  accountStatus: AccountStatus = 'PENDING_VERIFICATION',
) {
  const get = vi
    .spyOn(api, 'get')
    .mockImplementation(async (path) => (path === '/api/consents/me' ? consents : []));
  const router = renderRoutes('/onboarding', { auth: member(accountStatus) });
  return { get, router };
}

describe('약관 동의 단계', () => {
  it('동의하지 않았으면 약관 동의 화면을 먼저 보여 주고 본문 링크는 새 창으로 연다', async () => {
    openOnboarding(status(false));

    expect(
      await screen.findByRole('heading', { level: 1, name: '약관에 동의해 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('(필수) 이용약관에 동의합니다')).not.toBeChecked();
    expect(screen.getByLabelText('(필수) 개인정보처리방침에 동의합니다')).not.toBeChecked();
    expect(screen.getByLabelText('(필수) 증명서 수집·이용에 동의합니다')).not.toBeChecked();
    const link = screen.getByRole('link', { name: '증명서 수집·이용 동의 보기 (새 창)' });
    expect(link).toHaveAttribute('href', '/document-collection');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('머리에 제목과 4단계 중 1단계 표시가 있고, 홈 링크는 하나다', async () => {
    openOnboarding(status(false));
    // 현황을 확인하는 동안은 제목 없는 머리라서, 제목이 나타난 뒤의 머리를 본다.
    const title = await screen.findByRole('heading', { level: 1, name: '약관에 동의해 주세요' });
    const banner = screen.getByRole('banner');

    expect(banner).toContainElement(title);
    expect(within(banner).getByRole('list', { name: '4단계 중 1단계' })).toBeInTheDocument();
    expect(banner).not.toHaveClass('ub-jacket--school');
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('동의 현황을 확인하는 동안에도 머리가 하나 있다', () => {
    vi.spyOn(api, 'get').mockImplementation(() => new Promise(() => {}));
    renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });

    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
  });

  it('동의 현황을 못 받아도 머리(제목 "학적 인증")가 하나 있다', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(
      new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'),
    );
    renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });

    const title = await screen.findByRole('heading', { level: 1, name: '학적 인증' });
    expect(screen.getByRole('banner')).toContainElement(title);
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);
    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
  });

  it('이미 동의했으면 동의 화면 없이 학적 인증 화면으로 간다', async () => {
    openOnboarding(status(true));

    expect(
      await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('약관에 동의해 주세요')).not.toBeInTheDocument();
  });

  it('심사 중인 회원에게는 동의 현황을 묻지도 않는다', async () => {
    const { get } = openOnboarding(status(false), 'UNDER_REVIEW');

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/api/verifications/me', expect.anything()),
    );
    expect(get).not.toHaveBeenCalledWith('/api/consents/me', expect.anything());
  });

  it('체크하지 않고 제출하면 서버에 보내지 않고 항목별 오류를 보인다', async () => {
    openOnboarding(status(false));
    const post = vi.spyOn(api, 'post');
    await screen.findByRole('heading', { name: '약관에 동의해 주세요' });

    await userEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }));

    expect(screen.getByLabelText('(필수) 이용약관에 동의합니다')).toHaveAccessibleDescription(
      '동의해야 계속할 수 있습니다.',
    );
    expect(post).not.toHaveBeenCalled();
  });

  it('일부만 체크하면 보내지 않는다', async () => {
    openOnboarding(status(false));
    const post = vi.spyOn(api, 'post');
    await screen.findByRole('heading', { name: '약관에 동의해 주세요' });

    await userEvent.click(screen.getByLabelText('(필수) 이용약관에 동의합니다'));
    await userEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }));

    expect(post).not.toHaveBeenCalled();
    expect(screen.getByLabelText('(필수) 이용약관에 동의합니다')).not.toBeInvalid();
    expect(screen.getByLabelText('(필수) 개인정보처리방침에 동의합니다')).toBeInvalid();
  });

  it('전체 동의로 모두 체크해 제출하면 화면에 보여 준 버전 그대로 보내고 다음 단계로 간다', async () => {
    openOnboarding(status(false));
    const post = vi.spyOn(api, 'post').mockResolvedValue(status(true));
    await screen.findByRole('heading', { name: '약관에 동의해 주세요' });

    await userEvent.click(screen.getByLabelText('전체 동의'));
    expect(screen.getByLabelText('(필수) 증명서 수집·이용에 동의합니다')).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }));

    expect(post).toHaveBeenCalledExactlyOnceWith('/api/consents', {
      items: [
        { type: 'TERMS_OF_SERVICE', version: VERSION },
        { type: 'PRIVACY_POLICY', version: VERSION },
        { type: 'DOCUMENT_COLLECTION', version: VERSION },
      ],
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
  });

  it('전체 동의 뒤 하나를 풀면 전체 동의도 풀린다', async () => {
    openOnboarding(status(false));
    await screen.findByRole('heading', { name: '약관에 동의해 주세요' });

    await userEvent.click(screen.getByLabelText('전체 동의'));
    await userEvent.click(screen.getByLabelText('(필수) 개인정보처리방침에 동의합니다'));

    expect(screen.getByLabelText('전체 동의')).not.toBeChecked();
  });

  it('문서 버전이 바뀌어 거절되면 안내하고 현황을 다시 불러와 처음부터 다시 동의받는다', async () => {
    const { get } = openOnboarding(status(false));
    vi.spyOn(api, 'post').mockRejectedValue(
      new ApiError(409, 'INVALID_CONSENT', '동의 항목이 최신이 아닙니다. 화면을 새로 고쳐 주세요.'),
    );
    await screen.findByRole('heading', { name: '약관에 동의해 주세요' });
    await userEvent.click(screen.getByLabelText('전체 동의'));

    await userEvent.click(screen.getByRole('button', { name: '동의하고 계속하기' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('최신이 아닙니다');
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText('전체 동의')).not.toBeChecked();
  });

  it('동의 현황을 불러오지 못하면 오류와 다시 시도 버튼을 보인다', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockRejectedValueOnce(new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'))
      .mockResolvedValue(status(false));
    renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });

    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(
      await screen.findByRole('heading', { name: '약관에 동의해 주세요' }),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe('약관 본문 화면', () => {
  it.each([
    ['/terms', '이용약관'],
    ['/privacy', '개인정보처리방침'],
    ['/document-collection', '증명서 수집·이용 동의'],
  ])('%s는 로그인하지 않아도 볼 수 있고 시행일을 보여 준다', (path, title) => {
    renderRoutes(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByText(`시행일 ${VERSION}`)).toBeInTheDocument();
  });

  it('증명서 동의 문서에 수집 항목·목적·보유기간이 들어 있다', () => {
    renderRoutes('/document-collection');

    expect(screen.getByRole('heading', { name: '1. 수집 항목' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2. 수집·이용 목적' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '3. 보유 기간' })).toBeInTheDocument();
  });
});
