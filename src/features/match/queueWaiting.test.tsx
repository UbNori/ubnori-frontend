import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QueueWaiting } from './QueueWaiting';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(100_000);
});
afterEach(() => vi.useRealTimers());

const props = { startedAt: 88_000, connected: true, busy: null, error: null, onCancel: vi.fn() };

describe('QueueWaiting', () => {
  it('상대를 찾는 중이라 알리고 기다린 시간을 m:ss로 보인다', () => {
    render(<QueueWaiting {...props} />);

    expect(screen.getByRole('heading', { name: '상대를 찾는 중이에요' })).toBeInTheDocument();
    expect(screen.getByText('기다린 시간 0:12')).toBeInTheDocument();
  });

  it('시간이 가면 기다린 시간이 늘고, 그 글은 알림 영역이 아니다', () => {
    render(<QueueWaiting {...props} />);

    act(() => void vi.advanceTimersByTime(5000));

    const time = screen.getByText('기다린 시간 0:17');
    expect(time.closest('output, [aria-live], [role="status"], [role="alert"]')).toBeNull();
  });

  it('취소가 실패했다는 오류는 알림으로 보이고, 없으면 알림 자리도 없다', () => {
    const { rerender } = render(<QueueWaiting {...props} />);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    rerender(<QueueWaiting {...props} error="네트워크가 불안정해요." />);

    expect(screen.getByRole('alert')).toHaveTextContent('네트워크가 불안정해요.');
  });

  it('나타나면 제목으로 초점이 간다', () => {
    render(<QueueWaiting {...props} />);

    expect(screen.getByRole('heading', { name: '상대를 찾는 중이에요' })).toHaveFocus();
  });

  it('취소를 누르면 콜백을 부른다', async () => {
    const onCancel = vi.fn();
    render(<QueueWaiting {...props} onCancel={onCancel} />);

    await userEvent
      .setup({ advanceTimers: vi.advanceTimersByTime })
      .click(screen.getByRole('button', { name: '취소' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('취소하는 동안에는 버튼이 잠기고 로딩이다', () => {
    render(<QueueWaiting {...props} busy="cancel" />);

    const button = screen.getByRole('button', { name: /취소/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('연결이 끊기면 다시 연결하는 중이라고 알린다(그 글만 알림 영역)', () => {
    render(<QueueWaiting {...props} connected={false} />);

    expect(screen.getByRole('status')).toHaveTextContent('연결이 끊겨 다시 연결하는 중이에요');
  });

  it('연결돼 있으면 알림 영역이 비어 있다', () => {
    render(<QueueWaiting {...props} />);

    expect(screen.queryByRole('status')).toBeNull();
  });
});
