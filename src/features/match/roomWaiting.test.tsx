import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/shared/ui';
import { RoomWaiting } from './RoomWaiting';
import * as clipboard from './clipboard';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(100_000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const base = {
  code: 'K7M2QX',
  expiresAt: 100_000 + 581_000,
  busy: null,
  error: null,
  onClose: vi.fn(),
};
const view = (props: Partial<Parameters<typeof RoomWaiting>[0]> = {}) =>
  render(
    <ToastProvider>
      <RoomWaiting {...base} {...props} />
    </ToastProvider>,
  );
const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

describe('RoomWaiting', () => {
  it('방 닫기가 실패했다는 오류는 알림으로 보이고, 없으면 알림 자리도 없다', () => {
    const { unmount } = view();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    unmount();

    view({ error: '네트워크가 불안정해요.' });

    expect(screen.getByRole('alert')).toHaveTextContent('네트워크가 불안정해요.');
  });

  it('코드를 붙여 쓴 그대로 크게 보이고, 스크린리더에는 글자 하나씩 읽힌다', () => {
    view();

    expect(screen.getByRole('heading', { name: '친구에게 이 코드를 알려 주세요' })).toHaveFocus();
    expect(screen.getByText('K7M2QX')).toBeInTheDocument();
    expect(screen.getByText('코드: K 7 M 2 Q X')).toBeInTheDocument();
  });

  it('남은 시간을 m:ss로 보이고 시간이 가면 줄어든다', () => {
    view();
    expect(screen.getByText('남은 시간 9:41')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(2000));

    expect(screen.getByText('남은 시간 9:39')).toBeInTheDocument();
  });

  it('남은 시간이 0이면 곧 닫힌다고 알린다', () => {
    view({ expiresAt: 100_000 });

    expect(screen.getByText('방이 곧 닫혀요')).toBeInTheDocument();
    expect(screen.queryByText(/남은 시간/)).toBeNull();
  });

  it('남은 시간이 1초면 아직 닫히기 전이라 0:01로 보인다', () => {
    view({ expiresAt: 100_000 + 1000 });

    expect(screen.getByText('남은 시간 0:01')).toBeInTheDocument();
    expect(screen.queryByText('방이 곧 닫혀요')).toBeNull();
  });

  it('남은 시간을 모르면(판을 만드는 중) 시간 줄을 보이지 않는다', () => {
    view({ expiresAt: null });

    expect(screen.queryByText(/남은 시간|곧 닫혀요/)).toBeNull();
  });

  it('코드 복사: 붙여 쓴 코드를 복사하고 성공 토스트를 띄운다', async () => {
    const copy = vi.spyOn(clipboard, 'copyText').mockResolvedValue(true);
    view();

    await user().click(screen.getByRole('button', { name: '코드 복사' }));

    expect(copy).toHaveBeenCalledWith('K7M2QX');
    expect(await screen.findByText('코드를 복사했어요')).toBeInTheDocument();
  });

  it('코드 복사 실패: 직접 선택하라는 토스트', async () => {
    vi.spyOn(clipboard, 'copyText').mockResolvedValue(false);
    view();

    await user().click(screen.getByRole('button', { name: '코드 복사' }));

    expect(
      await screen.findByText('복사하지 못했어요. 코드를 직접 선택해 주세요'),
    ).toBeInTheDocument();
  });

  it('방 닫기를 누르면 콜백을 부른다', async () => {
    const onClose = vi.fn();
    view({ onClose });

    await user().click(screen.getByRole('button', { name: '방 닫기' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('닫는 동안에는 방 닫기가 잠기고 로딩이다', () => {
    view({ busy: 'cancel' });

    const button = screen.getByRole('button', { name: /방 닫기/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});
