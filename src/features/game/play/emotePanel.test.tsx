import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmoteCode } from '../protocol';
import { EmotePanel } from './EmotePanel';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const setup = (result = true) => {
  const onSend = vi.fn<(code: EmoteCode) => boolean>(() => result);
  const view = render(<EmotePanel onSend={onSend} />);
  return { onSend, view };
};
const toggle = () => screen.getByRole('button', { name: '이모티콘' });
const group = () => screen.getByRole('group', { name: '이모티콘 보내기' });
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('EmotePanel', () => {
  it('처음엔 접혀 있고, 누르면 칩 8개가 표 순서로 펼쳐진다', () => {
    setup();
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group')).toBeNull();

    fireEvent.click(toggle());

    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(group())
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      '행운을 빌어요',
      '멋져요',
      '대단해요',
      '아차',
      '고마워요',
      '미안해요',
      '응원해요',
      '수고했어요',
    ]);
  });

  it('토글을 다시 누르면 접는다', () => {
    setup();
    fireEvent.click(toggle());

    fireEvent.click(toggle());

    expect(screen.queryByRole('group')).toBeNull();
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
  });

  it('칩을 누르면 그 코드를 한 번 보내고 접으며 포커스를 토글로 돌린다', () => {
    const { onSend } = setup();
    fireEvent.click(toggle());

    fireEvent.click(screen.getByRole('button', { name: '수고했어요' }));

    expect(onSend).toHaveBeenCalledTimes(1);
    expect(onSend).toHaveBeenCalledWith('GG');
    expect(screen.queryByRole('group')).toBeNull();
    expect(toggle()).toHaveFocus();
  });

  it('보낸 뒤 2초 동안 토글이 잠겨 눌러도 펼쳐지지 않고, 지나면 다시 펼 수 있다', () => {
    setup();
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: '멋져요' }));

    expect(toggle()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(toggle());
    expect(screen.queryByRole('group')).toBeNull();

    advance(1999);
    expect(toggle()).toHaveAttribute('aria-disabled', 'true');
    advance(1);
    expect(toggle()).not.toHaveAttribute('aria-disabled');
    fireEvent.click(toggle());
    expect(group()).toBeInTheDocument();
  });

  it('잠금 중에는 어떻게 눌러도 더 보내지 않는다', () => {
    const { onSend } = setup();
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: '멋져요' }));

    fireEvent.click(toggle());
    fireEvent.click(toggle());

    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('보내지 못했으면(연결 없음) 펼친 채 그대로이고 잠그지 않아 다시 보낼 수 있다', () => {
    const { onSend } = setup(false);
    fireEvent.click(toggle());

    fireEvent.click(screen.getByRole('button', { name: '아차' }));

    expect(group()).toBeInTheDocument();
    expect(toggle()).not.toHaveAttribute('aria-disabled');
    fireEvent.click(screen.getByRole('button', { name: '아차' }));
    expect(onSend).toHaveBeenCalledTimes(2);
  });

  it('언마운트하면 잠금 타이머를 치운다', () => {
    const { view } = setup();
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: '멋져요' }));
    const withLock = vi.getTimerCount();

    view.unmount();

    // React 자신의 타이머가 남을 수 있어 0은 아니다. 잠금 타이머 하나만 줄어드는지 본다.
    expect(vi.getTimerCount()).toBe(withLock - 1);
  });
});
