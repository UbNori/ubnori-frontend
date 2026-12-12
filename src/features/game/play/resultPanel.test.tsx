import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { paths } from '@/app/paths';
import { testSchoolEntry } from '@/features/ranking/testing';
import { createQueryClient } from '@/shared/api';
import { ToastProvider } from '@/shared/ui';
import type { GameRecord, RecordState } from '../record/recordApi';
import type { SchoolStanding } from '../record/schoolStanding';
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
const win = { gameId: 'g1', mySeat: 0, winnerSeat: 0, endReason: 'COMPLETED' } as const;

const noStanding: SchoolStanding = { status: 'idle', standing: null, minGames: null };
const standingOf = (over: Partial<SchoolStanding>): SchoolStanding => ({ ...noStanding, ...over });

function LocationState() {
  return <p data-testid="loc">{JSON.stringify(useLocation().state)}</p>;
}
function panel(
  game: Parameters<typeof ResultPanel>[0]['game'],
  state: RecordState = idle,
  schoolStanding: SchoolStanding = noStanding,
) {
  return render(
    <MemoryRouter>
      <ResultPanel game={game} record={state} schoolStanding={schoolStanding} />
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
    const lost = panel({ gameId: 'g1', mySeat: 0, winnerSeat: 1, endReason: 'IDLE_FORFEIT' });
    expect(screen.getByRole('heading', { name: '졌어요' })).toBeInTheDocument();
    expect(screen.getByText('다음 판엔 이길 수 있어요')).toBeInTheDocument();
    expect(screen.getByText('시간 초과 기권')).toBeInTheDocument();
    expect(screen.queryByText('졸업장')).toBeNull();
    expect(screen.getByLabelText('결과')).toHaveClass('ub-result--lose');
    lost.unmount();

    panel({ gameId: 'g1', mySeat: 0, winnerSeat: 1, endReason: 'ABSENT_FORFEIT' });
    expect(screen.getByText('연결 끊김 기권')).toBeInTheDocument();
  });

  it('내 자리를 모르면 "게임이 끝났어요"이고 카드 변형이 없다', () => {
    panel({ gameId: 'g1', mySeat: null, winnerSeat: 0, endReason: 'COMPLETED' });

    expect(screen.getByRole('heading', { name: '게임이 끝났어요' })).toBeInTheDocument();
    expect(screen.getByLabelText('결과')).not.toHaveClass('ub-result--win', 'ub-result--lose');
    expect(screen.queryByText('다음 판엔 이길 수 있어요')).toBeNull();
    expect(screen.queryByText('졸업장')).toBeNull();
  });

  it('자리도 승자도 모를 때(null 둘)는 이긴 것으로 치지 않는다', () => {
    panel({ gameId: 'g1', mySeat: null, winnerSeat: null, endReason: null });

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
        <ResultPanel game={win} record={ready()} schoolStanding={noStanding} />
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

describe('ResultPanel: 학교 점수', () => {
  const lose = { gameId: 'g1', mySeat: 0, winnerSeat: 1, endReason: 'COMPLETED' } as const;
  const withCounted = (schoolCounted: boolean, mmrDelta: number | null = 12) =>
    ready(
      record({
        players: [
          {
            seat: 0,
            nickname: '윷꾼검사',
            university: null,
            finishedPieces: 4,
            mmrDelta,
            schoolCounted,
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
      }),
    );
  const block = () => screen.queryByLabelText('학교 점수');

  it('이겼고 반영됐으면 쌓였다고, 졌고 반영됐으면 들어갔다고 한다', () => {
    const view = panel(win, withCounted(true));
    expect(block()).toHaveTextContent('이긴 판이 우리 학교 기록에 쌓였어요');
    view.unmount();

    panel(lose, withCounted(true));
    expect(block()).toHaveTextContent('이 판이 우리 학교 기록에 들어갔어요');
    expect(block()).not.toHaveTextContent('쌓였어요');
  });

  it('반영 한도를 넘은 판은 한도 문구만 있고 쌓였다는 말이 없다', () => {
    panel(
      win,
      withCounted(false),
      standingOf({ status: 'ready', standing: testSchoolEntry(2, 3) }),
    );

    expect(block()).toHaveTextContent('반영 한도를 넘어 학교 기록에는 안 들어갔어요');
    expect(block()).not.toHaveTextContent('쌓였어요');
    expect(block()).not.toHaveTextContent('이 판이 우리 학교 기록에 들어갔어요');
    expect(block()).not.toHaveTextContent('이번 시즌');
    expect(screen.queryByRole('link', { name: '랭킹 보기' })).toBeNull();
  });

  it('점수에 안 넣은 판·기록이 없을 때·내 자리를 모를 때는 블록이 없다', () => {
    const cases: RecordState[] = [
      withCounted(true, null),
      idle,
      { status: 'loading', record: null },
      { status: 'unavailable', record: null },
      ready(record({ mySeat: 5 })),
    ];
    for (const state of cases) {
      const view = panel(
        win,
        state,
        standingOf({ status: 'ready', standing: testSchoolEntry(2, 3) }),
      );
      expect(block()).toBeNull();
      view.unmount();
    }
  });

  it('위치를 불러오는 중이면 그렇게 알려 준다', () => {
    panel(win, withCounted(true), standingOf({ status: 'loading' }));

    expect(block()).toHaveTextContent('학교 순위를 불러오는 중이에요');
    expect(screen.queryByRole('link', { name: '랭킹 보기' })).toBeNull();
  });

  it('순위가 있으면 학교·시즌 순위·승률과 랭킹 보기 링크가 보인다', () => {
    panel(
      win,
      withCounted(true),
      standingOf({
        status: 'ready',
        standing: {
          ...testSchoolEntry(2, 3, { winRate: 0.6 }),
          university: { ...testSchoolEntry(2, 3).university, shortName: '가야' },
        },
        minGames: 50,
      }),
    );

    expect(block()).toHaveTextContent('가야 · 이번 시즌 3위 · 승률 60.0%');
    expect(screen.getByRole('link', { name: '랭킹 보기' })).toHaveAttribute('href', paths.ranking);
  });

  it('순위가 없으면 몇 판 더 필요한지(모르면 순위 없음만) 말하고 0위·null이 보이지 않는다', () => {
    const entry = {
      ...testSchoolEntry(2, null, { games: 1 }),
      university: { ...testSchoolEntry(2, null).university, shortName: '가야' },
    };
    const view = panel(
      win,
      withCounted(true),
      standingOf({ status: 'ready', standing: entry, minGames: 50 }),
    );
    expect(block()).toHaveTextContent('가야 · 이번 시즌 순위 없음 · 순위까지 49판 더');
    expect(screen.getByRole('link', { name: '랭킹 보기' })).toBeInTheDocument();
    view.unmount();

    panel(win, withCounted(true), standingOf({ status: 'ready', standing: entry, minGames: null }));
    expect(block()).toHaveTextContent('가야 · 이번 시즌 순위 없음');
    expect(block()).not.toHaveTextContent(/판 더|0위|null|undefined/);
  });

  it('위치를 못 불러왔거나 내 학교 줄이 없으면 반영 줄만 남는다', () => {
    for (const s of [
      standingOf({ status: 'unavailable' }),
      standingOf({ status: 'idle' }),
      standingOf({ status: 'ready', standing: null }),
    ]) {
      const view = panel(win, withCounted(true), s);
      expect(block()).toHaveTextContent('이긴 판이 우리 학교 기록에 쌓였어요');
      expect(screen.queryByRole('link', { name: '랭킹 보기' })).toBeNull();
      expect(block()).not.toHaveTextContent('이번 시즌');
      view.unmount();
    }
  });

  it('MMR 줄은 여전히 하나뿐인 status다', () => {
    panel(win, withCounted(true), standingOf({ status: 'loading' }));

    expect(screen.getAllByRole('status')).toHaveLength(1);
  });
});

describe('ResultPanel: 상대 신고', () => {
  const reportButton = () => screen.queryByRole('button', { name: '상대 신고' });
  const result = (game: Parameters<typeof ResultPanel>[0]['game'], state: RecordState) => (
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <ResultPanel game={game} record={state} schoolStanding={noStanding} />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );

  it('기록이 있으면 상대를 신고할 수 있다', () => {
    render(result(win, ready()));

    fireEvent.click(reportButton()!);

    expect(screen.getByRole('dialog', { name: '봇상대 님을 신고할까요?' })).toBeInTheDocument();
  });

  it('기록을 아직 못 받았거나 못 불러오면 버튼이 없다', () => {
    for (const status of ['idle', 'loading', 'unavailable'] as const) {
      const view = render(result(win, { status, record: null }));
      expect(reportButton()).toBeNull();
      view.unmount();
    }
  });

  it('내 자리를 모르거나 기록에 상대가 없으면 버튼이 없다', () => {
    const unknown = render(result({ ...win, mySeat: null }, ready()));
    expect(reportButton()).toBeNull();
    unknown.unmount();

    render(result(win, ready(record({ players: [record().players[0]!] }))));
    expect(reportButton()).toBeNull();
  });

  it('다른 판으로 바뀌면 열어 둔 신고 창이 닫힌다', () => {
    const view = render(result(win, ready()));
    fireEvent.click(reportButton()!);

    view.rerender(result({ ...win, gameId: 'g2' }, ready()));

    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
