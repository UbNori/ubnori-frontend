import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EmoteCode } from '../protocol';
import { EmoteBubble } from './EmoteBubble';

const T0 = 1_000_000;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => vi.useRealTimers());

const bubble = () => document.querySelector('output.ub-emote') as HTMLOutputElement;
const entry = (emote: EmoteCode, receivedAt = Date.now()) => ({ emote, receivedAt });
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('EmoteBubble', () => {
  it('방금 받은 이모티콘의 문구를 알림 영역에 보이고, 내 것·상대 것을 클래스로 나눈다', () => {
    const { rerender } = render(<EmoteBubble entry={entry('GG')} mine={false} />);

    expect(bubble()).toHaveTextContent('수고했어요');
    expect(bubble()).toHaveClass('ub-emote--theirs');
    expect(bubble()).not.toHaveClass('ub-emote--mine');

    rerender(<EmoteBubble entry={entry('GG')} mine />);
    expect(bubble()).toHaveClass('ub-emote--mine');
  });

  it('스크린리더가 보낸 쪽을 알 수 있게 눈에 안 보이는 머리말을 붙인다', () => {
    const { rerender } = render(<EmoteBubble entry={entry('GG')} mine={false} />);
    expect(bubble()).toHaveTextContent('상대: 수고했어요');
    expect(bubble().querySelector('.ub-visually-hidden')).toHaveTextContent('상대:');

    rerender(<EmoteBubble entry={entry('GG')} mine />);
    expect(bubble()).toHaveTextContent('나: 수고했어요');
  });

  it('받은 지 3초가 되면 스스로 비운다', () => {
    render(<EmoteBubble entry={entry('NICE')} mine />);

    advance(2999);
    expect(bubble()).toHaveTextContent('멋져요');
    advance(1);
    expect(bubble()).toBeEmptyDOMElement();
  });

  it('받은 지 오래된 이모티콘(재접속 뒤 남은 값)은 처음부터 비어 있다', () => {
    render(<EmoteBubble entry={entry('NICE', T0 - 10_000)} mine />);

    expect(bubble()).toBeEmptyDOMElement();
  });

  it('같은 문구를 다시 받으면 그 시점부터 3초를 다시 센다', () => {
    const { rerender } = render(<EmoteBubble entry={entry('GG')} mine={false} />);
    advance(2000);

    rerender(<EmoteBubble entry={entry('GG', Date.now())} mine={false} />);
    advance(2999);
    expect(bubble()).toHaveTextContent('수고했어요');
    advance(1);
    expect(bubble()).toBeEmptyDOMElement();
  });

  it('다른 문구를 받으면 바로 바뀐다', () => {
    const { rerender } = render(<EmoteBubble entry={entry('GG')} mine={false} />);
    advance(500);

    rerender(<EmoteBubble entry={entry('WOW', Date.now())} mine={false} />);

    expect(bubble()).toHaveTextContent('대단해요');
  });

  it('표에 없는 코드는 비어 있다', () => {
    render(<EmoteBubble entry={entry('NOPE' as EmoteCode)} mine />);

    expect(bubble()).toBeEmptyDOMElement();
  });

  it('받은 것이 없으면(null) 비어 있고, 항상 알림 영역은 있다', () => {
    render(<EmoteBubble entry={null} mine />);

    expect(bubble()).toBeEmptyDOMElement();
    expect(screen.getByRole('status')).toBe(bubble());
  });

  it('언마운트하면 타이머가 남지 않는다', () => {
    const { unmount } = render(<EmoteBubble entry={entry('GG')} mine />);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
