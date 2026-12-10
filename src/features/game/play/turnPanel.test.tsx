import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TurnPanel } from './TurnPanel';

function panel(props: Partial<React.ComponentProps<typeof TurnPanel>> = {}) {
  return render(
    <TurnPanel myTurn secondsLeft={null} opponentAbsent={null} autoPlayed={false} {...props} />,
  );
}

describe('TurnPanel', () => {
  it('내 차례와 상대 차례를 글자로 알린다', () => {
    const mine = panel({ myTurn: true });
    expect(screen.getByText('내 차례예요')).toBeInTheDocument();
    mine.unmount();

    panel({ myTurn: false });
    expect(screen.getByText('상대 차례예요')).toBeInTheDocument();
  });

  it('차례를 모르면(null) 차례 문구가 없다', () => {
    panel({ myTurn: null });

    expect(screen.queryByText('내 차례예요')).toBeNull();
    expect(screen.queryByText('상대 차례예요')).toBeNull();
  });

  it('남은 시간은 글자로 보이고 매초 읽히지 않게 live 영역이 아니다', () => {
    panel({ secondsLeft: 7 });

    const time = screen.getByText('남은 시간 7초');
    expect(time).toBeInTheDocument();
    expect(time.closest('[role], [aria-live]')).toBeNull();
  });

  it('남은 시간이 없으면(null) 보이지 않는다', () => {
    panel({ secondsLeft: null });

    expect(screen.queryByText(/남은 시간/)).toBeNull();
  });

  it('상대가 연결을 잃으면 상태로 알리고, 남은 시간이 있으면 기권까지 시간을 적는다', () => {
    const view = panel({ opponentAbsent: { secondsLeft: 12 } });
    expect(screen.getByRole('status').textContent).toBe('상대가 연결을 잃었어요');
    // 남은 초는 live 영역 밖에 있어, 바뀔 때마다 스크린리더가 읽지 않는다.
    expect(screen.getByText('12초 뒤 기권')).toBeInTheDocument();
    expect(screen.getByRole('status')).not.toContainElement(screen.getByText('12초 뒤 기권'));
    view.unmount();

    panel({ opponentAbsent: { secondsLeft: null } });
    expect(screen.getByRole('status').textContent).toBe('상대가 연결을 잃었어요');
  });

  it('시간 초과로 서버가 대신 진행했으면 상태로 알린다', () => {
    panel({ autoPlayed: true });

    expect(screen.getByRole('status')).toHaveTextContent('시간 초과로 자동 진행됐어요');
  });

  it('알릴 것이 없으면 상태 영역이 없다', () => {
    panel();

    expect(screen.queryByRole('status')).toBeNull();
  });
});
