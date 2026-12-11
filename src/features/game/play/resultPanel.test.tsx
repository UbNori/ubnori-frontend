import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/paths';
import type { GameRecord, RecordState } from '../record/recordApi';
import { ResultPanel } from './ResultPanel';

const school = {
  name: '새빛대학교',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};
const record = (over: Partial<GameRecord> = {}, mine: number | null = 12): GameRecord => ({
  mode: 'QUICK',
  mySeat: 0,
  players: [
    {
      seat: 0,
      nickname: '윷꾼검사',
      university: school,
      finishedPieces: 4,
      mmrDelta: mine,
      schoolCounted: true,
    },
    {
      seat: 1,
      nickname: '봇상대',
      university: null,
      finishedPieces: 2,
      mmrDelta: -12,
      schoolCounted: true,
    },
  ],
  ...over,
});
const ready = (r: GameRecord = record()): RecordState => ({ status: 'ready', record: r });
const idle: RecordState = { status: 'idle', record: null };
const win = { mySeat: 0, winnerSeat: 0, endReason: 'COMPLETED' } as const;

function LocationState() {
  return <p data-testid="loc">{JSON.stringify(useLocation().state)}</p>;
}
function panel(game: Parameters<typeof ResultPanel>[0]['game'], state: RecordState = idle) {
  return render(
    <MemoryRouter>
      <ResultPanel game={game} record={state} />
      <LocationState />
    </MemoryRouter>,
  );
}
const mmr = () => screen.getByRole('status');

describe('ResultPanel: 승패', () => {
  it('이기면 졸업장 카드와 이유', () => {
    panel(win);

    expect(screen.getByRole('heading', { name: '이겼어요' })).toBeInTheDocument();
    expect(screen.getByText('졸업장')).toBeInTheDocument();
    expect(screen.getByText('졸업 완주')).toBeInTheDocument();
    expect(screen.queryByText('다음 판엔 이길 수 있어요')).toBeNull();
    expect(screen.getByLabelText('결과')).toHaveClass('ub-result--win');
  });

  it('지면 아쉬운 결과 카드와 격려, 이유 두 가지', () => {
    const lost = panel({ mySeat: 0, winnerSeat: 1, endReason: 'IDLE_FORFEIT' });
    expect(screen.getByRole('heading', { name: '졌어요' })).toBeInTheDocument();
    expect(screen.getByText('다음 판엔 이길 수 있어요')).toBeInTheDocument();
    expect(screen.getByText('시간 초과 기권')).toBeInTheDocument();
    expect(screen.queryByText('졸업장')).toBeNull();
    expect(screen.getByLabelText('결과')).toHaveClass('ub-result--lose');
    lost.unmount();

    panel({ mySeat: 0, winnerSeat: 1, endReason: 'ABSENT_FORFEIT' });
    expect(screen.getByText('연결 끊김 기권')).toBeInTheDocument();
  });

  it('내 자리를 모르면 "게임이 끝났어요"이고 카드 변형이 없다', () => {
    panel({ mySeat: null, winnerSeat: 0, endReason: 'COMPLETED' });

    expect(screen.getByRole('heading', { name: '게임이 끝났어요' })).toBeInTheDocument();
    expect(screen.getByLabelText('결과')).not.toHaveClass('ub-result--win', 'ub-result--lose');
    expect(screen.queryByText('다음 판엔 이길 수 있어요')).toBeNull();
    expect(screen.queryByText('졸업장')).toBeNull();
  });

  it('자리도 승자도 모를 때(null 둘)는 이긴 것으로 치지 않는다', () => {
    panel({ mySeat: null, winnerSeat: null, endReason: null });

    expect(screen.getByRole('heading', { name: '게임이 끝났어요' })).toBeInTheDocument();
    expect(screen.queryByText('졸업장')).toBeNull();
  });

  it('기록이 오기 전·실패했을 때도 방송으로 받은 승패가 보인다', () => {
    const view = panel(win, { status: 'loading', record: null });
    expect(screen.getByRole('heading', { name: '이겼어요' })).toBeInTheDocument();
    view.unmount();

    panel(win, { status: 'unavailable', record: null });
    expect(screen.getByRole('heading', { name: '이겼어요' })).toBeInTheDocument();
  });
});

describe('ResultPanel: 점수 줄', () => {
  it('상태마다 문구가 다르다', () => {
    const cases: [RecordState, string][] = [
      [{ status: 'loading', record: null }, '점수를 계산하는 중이에요'],
      [ready(record({}, 12)), 'MMR +12'],
      [ready(record({}, -12)), 'MMR -12'],
      [ready(record({}, 0)), 'MMR ±0'],
      [ready(record({}, null)), '점수에 반영되지 않은 판이에요'],
      [{ status: 'unavailable', record: null }, '점수 변동을 불러오지 못했어요'],
      [ready(record({ mySeat: 5 })), '점수 변동을 불러오지 못했어요'],
    ];
    for (const [state, text] of cases) {
      const view = panel(win, state);
      expect(mmr()).toHaveTextContent(text);
      view.unmount();
    }
  });

  it('null을 0으로 읽지 않는다', () => {
    panel(win, ready(record({}, null)));

    expect(mmr()).not.toHaveTextContent(/\+0|±0/);
  });

  it('idle이면 비어 있지만 상태가 바뀌어도 같은 요소다', () => {
    const view = panel(win, idle);
    const before = mmr();
    expect(before).toBeEmptyDOMElement();

    view.rerender(
      <MemoryRouter>
        <ResultPanel game={win} record={ready()} />
      </MemoryRouter>,
    );

    expect(mmr()).toBe(before);
    expect(mmr()).toHaveTextContent('MMR +12');
  });
});

describe('ResultPanel: 양쪽 요약', () => {
  it('기록이 있으면 내 줄이 먼저이고 "나"가 붙으며, 학교가 없으면 이름만 보인다', () => {
    panel(win, ready(record({ mySeat: 1 })));

    const items = within(screen.getByRole('list', { name: '양쪽 결과' })).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('봇상대');
    expect(items[0]).toHaveTextContent('나');
    expect(items[0]).toHaveTextContent('졸업 2/4');
    expect(within(items[0]!).queryByRole('img')).toBeNull();
    expect(items[1]).toHaveTextContent('윷꾼검사');
    expect(items[1]).not.toHaveTextContent('나');
    expect(within(items[1]!).getByRole('img', { name: '새빛대학교' })).toBeInTheDocument();
  });

  it('기록이 준비되지 않았으면 요약이 없다', () => {
    panel(win, { status: 'loading', record: null });

    expect(screen.queryByRole('list', { name: '양쪽 결과' })).toBeNull();
  });
});

describe('ResultPanel: 버튼', () => {
  it('로비로는 항상 있다', () => {
    panel(win);

    expect(screen.getByRole('link', { name: '로비로' })).toHaveAttribute('href', paths.lobby);
  });

  it('다시 하기는 빠른 대전 기록이 준비됐을 때만, 로비로 rematch를 실어 보낸다', () => {
    panel(win, ready());
    expect(screen.getByTestId('loc')).toHaveTextContent('null');

    const again = screen.getByRole('link', { name: '다시 하기' });
    expect(again).toHaveAttribute('href', paths.lobby);
    fireEvent.click(again);

    expect(screen.getByTestId('loc')).toHaveTextContent('{"rematch":true}');
  });

  it('친선전·모르는 종류·기록 전·실패에서는 다시 하기가 없다', () => {
    const states: RecordState[] = [
      ready(record({ mode: 'FRIENDLY' })),
      ready(record({ mode: null })),
      { status: 'loading', record: null },
      { status: 'unavailable', record: null },
      idle,
    ];
    for (const state of states) {
      const view = panel(win, state);
      expect(screen.queryByRole('link', { name: '다시 하기' })).toBeNull();
      expect(screen.getByRole('link', { name: '로비로' })).toBeInTheDocument();
      view.unmount();
    }
  });
});
