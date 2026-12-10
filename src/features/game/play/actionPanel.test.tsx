import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TurnInfo, YutResult } from '../protocol';
import { ActionPanel } from './ActionPanel';

const turn = (throwsLeft: number, pending: YutResult[] = []): TurnInfo => ({
  pending,
  throwsLeft,
  bonusThrows: 0,
});

function panel(props: Partial<React.ComponentProps<typeof ActionPanel>> = {}) {
  const onSelect = vi.fn();
  const onThrow = vi.fn();
  const view = render(
    <ActionPanel
      turn={turn(1)}
      myTurn
      awaiting={false}
      selected={null}
      onSelect={onSelect}
      onThrow={onThrow}
      {...props}
    />,
  );
  return { ...view, onSelect, onThrow };
}

describe('ActionPanel: 던지기 단계', () => {
  it('내 차례면 던지기 버튼이 켜지고 누르면 한 번 부른다', () => {
    const { onThrow } = panel();

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(onThrow).toHaveBeenCalledTimes(1);
    expect(screen.getByText('윷을 던지세요')).toBeInTheDocument();
  });

  it('방송을 기다리는 중이면 눌러도 부르지 않고 바쁨으로 알린다', () => {
    const { onThrow } = panel({ awaiting: true });
    const button = screen.getByRole('button', { name: '윷 던지기' });

    fireEvent.click(button);

    expect(onThrow).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });

  it('상대 차례면 버튼이 잠기고 이유를 말한다', () => {
    const { onThrow } = panel({ myTurn: false });

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(onThrow).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '윷 던지기' })).toBeDisabled();
    expect(screen.getByText('차례를 기다리는 중이에요')).toBeInTheDocument();
  });

  it('쌓인 결과가 있어도 던질 기회가 남았으면 칩은 보이되 고를 수 없다', () => {
    const { onSelect } = panel({ turn: turn(1, ['YUT']) });
    const chip = screen.getByRole('button', { name: '윷 ×1' });

    fireEvent.click(chip);

    expect(chip).toBeDisabled();
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByText('한 번 더 던질 수 있어요')).toBeInTheDocument();
  });
});

describe('ActionPanel: 이동 단계', () => {
  const moving = turn(0, ['DO', 'DO', 'MO']);

  it('던지기 버튼 없이 종류별 칩을 개수와 함께 보이고, 누르면 그 결과를 알린다', () => {
    const { onSelect } = panel({ turn: moving });

    expect(screen.queryByRole('button', { name: '윷 던지기' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '도 ×2' }));
    expect(onSelect).toHaveBeenCalledWith('DO');
    expect(screen.getByRole('button', { name: '모 ×1' })).toBeInTheDocument();
    expect(screen.getByText('쓸 결과를 고르고 움직일 말을 누르세요')).toBeInTheDocument();
  });

  it('고른 결과의 칩만 눌림 상태로 알린다', () => {
    panel({ turn: moving, selected: 'DO' });

    expect(screen.getByRole('button', { name: '도 ×2' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '모 ×1' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('결과 종류가 하나면 말을 누르라고만 안내한다', () => {
    panel({ turn: turn(0, ['DO', 'DO']) });

    expect(screen.getByText('움직일 말을 누르세요')).toBeInTheDocument();
  });

  it('방송을 기다리는 중이거나 상대 차례면 칩을 고를 수 없다', () => {
    const waiting = panel({ turn: moving, awaiting: true });
    expect(screen.getByRole('button', { name: '도 ×2' })).toBeDisabled();
    waiting.unmount();

    const theirs = panel({ turn: moving, myTurn: false });
    expect(screen.getByRole('button', { name: '도 ×2' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '도 ×2' }));
    expect(theirs.onSelect).not.toHaveBeenCalled();
    expect(screen.getByText('차례를 기다리는 중이에요')).toBeInTheDocument();
  });

  it('쌓인 결과도 던질 기회도 없으면 버튼이 하나도 없다', () => {
    panel({ turn: turn(0) });

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});

describe('ActionPanel: 접근성', () => {
  it('단계 안내는 live 영역(status)에 있어 단계가 바뀌면 읽힌다', () => {
    panel();

    expect(screen.getByRole('status')).toHaveTextContent('윷을 던지세요');
  });

  it('던지기 버튼에 있던 초점이 버튼이 사라질 때 조작 영역으로 옮겨진다', () => {
    const { rerender, onSelect, onThrow } = panel();
    screen.getByRole('button', { name: '윷 던지기' }).focus();
    expect(screen.getByRole('button', { name: '윷 던지기' })).toHaveFocus();

    rerender(
      <ActionPanel
        turn={turn(0, ['DO', 'MO'])}
        myTurn
        awaiting={false}
        selected={null}
        onSelect={onSelect}
        onThrow={onThrow}
      />,
    );

    expect(screen.getByRole('group', { name: '조작' })).toHaveFocus();
  });

  it('초점이 다른 곳(입력 칸 등)에 있으면 빼앗지 않는다', () => {
    const outside = document.createElement('input');
    document.body.append(outside);
    const { rerender, onSelect, onThrow } = panel();
    outside.focus();

    rerender(
      <ActionPanel
        turn={turn(0, ['DO', 'MO'])}
        myTurn
        awaiting={false}
        selected={null}
        onSelect={onSelect}
        onThrow={onThrow}
      />,
    );

    expect(outside).toHaveFocus();
    outside.remove();
  });

  it('이 영역에 초점이 있던 적이 없으면 단계가 바뀌어도 초점을 가져오지 않는다', () => {
    const { rerender, onSelect, onThrow } = panel();
    expect(document.body).toHaveFocus();

    rerender(
      <ActionPanel
        turn={turn(0, ['DO', 'MO'])}
        myTurn
        awaiting={false}
        selected={null}
        onSelect={onSelect}
        onThrow={onThrow}
      />,
    );

    expect(document.body).toHaveFocus();
  });
});
