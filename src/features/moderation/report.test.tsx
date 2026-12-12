import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import { ReportButton } from './ReportButton';
import { reportReasonLabel } from './reportApi';

const user = userEvent.setup();
afterEach(() => vi.restoreAllMocks());

const opener = () => screen.getByRole('button', { name: '상대 신고' });
const dialog = () => screen.getByRole('dialog', { name: '이모b 님을 신고할까요?' });
const send = () => user.click(within(dialog()).getByRole('button', { name: '신고하기' }));
const reason = (name: string) => within(dialog()).getByRole('radio', { name });
const memo = () => within(dialog()).getByRole('textbox', { name: '설명' });
const posts = () => vi.spyOn(api, 'post').mockResolvedValue({ id: 1 });
const fails = (error: ApiError) => vi.spyOn(api, 'post').mockRejectedValue(error);

async function open() {
  render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <ReportButton gameId="g1" opponent="이모b">
          상대 신고
        </ReportButton>
      </ToastProvider>
    </QueryClientProvider>,
  );
  await user.click(opener());
}

describe('신고 창', () => {
  it('사유를 고르지 않으면 보내지 않고 알린다', async () => {
    const post = posts();
    await open();

    await send();

    expect(within(dialog()).getByRole('alert')).toHaveTextContent('신고 사유를 골라 주세요.');
    expect(post).not.toHaveBeenCalled();
  });

  it('기타는 설명이 있어야 한다', async () => {
    const post = posts();
    await open();

    await user.click(reason('기타 (설명 필수)'));
    await user.type(memo(), '   ');
    await send();

    expect(within(dialog()).getByText('기타일 때는 설명을 적어 주세요.')).toBeInTheDocument();
    expect(memo()).toHaveAttribute('aria-invalid', 'true');
    expect(post).not.toHaveBeenCalled();
  });

  it('고른 사유와 다듬은 설명을 보내고 창을 닫는다', async () => {
    const post = posts();
    await open();

    await user.click(reason('기타 (설명 필수)'));
    await user.type(memo(), '  욕설  ');
    await send();

    expect(post).toHaveBeenCalledWith('/api/reports', {
      gameId: 'g1',
      reason: 'OTHER',
      memo: '욕설',
    });
    expect(await screen.findByText('신고를 접수했어요.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('설명이 비면 memo를 빼고 보낸다', async () => {
    const post = posts();
    await open();

    await user.click(reason('비매너'));
    await send();

    expect(post.mock.calls[0]![1]).toStrictEqual({ gameId: 'g1', reason: 'BAD_MANNERS' });
  });

  it('이미 신고한 판이면 창을 닫고 서버 문구를 알린다', async () => {
    fails(new ApiError(409, 'REPORT_ALREADY_SUBMITTED', '이미 이 판의 상대를 신고했습니다.'));
    await open();

    await user.click(reason('부정행위'));
    await send();

    expect(await screen.findByText('이미 이 판의 상대를 신고했습니다.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('그 밖의 실패는 창과 입력을 남긴다', async () => {
    fails(new ApiError(404, 'REPORT_GAME_NOT_FOUND', '판을 찾을 수 없습니다.'));
    await open();

    await user.click(reason('타교생·도용 의심'));
    await user.type(memo(), '학교가 달라 보여요');
    await send();

    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('판을 찾을 수 없습니다.');
    expect(reason('타교생·도용 의심')).toBeChecked();
    expect(memo()).toHaveValue('학교가 달라 보여요');
  });

  it('서버가 설명을 거절하면 설명 칸에 붙인다', async () => {
    fails(
      new ApiError(400, 'INVALID_INPUT', '입력값이 올바르지 않습니다.', [
        { field: 'memo', reason: '설명은 500자 이하여야 합니다.' },
      ]),
    );
    await open();

    await user.click(reason('불쾌한 닉네임'));
    await send();

    expect(await within(dialog()).findByText('설명은 500자 이하여야 합니다.')).toBeInTheDocument();
    expect(memo()).toHaveAttribute('aria-invalid', 'true');
    expect(within(dialog()).queryByText('입력값이 올바르지 않습니다.')).toBeNull();
  });

  it('보내는 동안에는 두 번 보내지 않고 닫히지도 않는다', async () => {
    const post = vi.spyOn(api, 'post').mockReturnValue(new Promise(() => {}));
    await open();

    await user.click(reason('비매너'));
    await send();
    await send();
    await user.keyboard('{Escape}');

    expect(post).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeInTheDocument();
    expect(within(dialog()).getByRole('button', { name: '취소' })).toBeDisabled();
  });

  it('다시 열면 입력이 비어 있다', async () => {
    posts();
    await open();

    await user.click(reason('비매너'));
    await user.type(memo(), '메모');
    await user.click(within(dialog()).getByRole('button', { name: '취소' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(opener());

    expect(reason('비매너')).not.toBeChecked();
    expect(memo()).toHaveValue('');
  });

  it('모르는 사유는 알 수 없음이다', () => {
    expect(reportReasonLabel('BAD_MANNERS')).toBe('비매너');
    expect(reportReasonLabel('NEW_REASON')).toBe('알 수 없음');
  });
});
