import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paths } from '@/app/paths';
import type { SchoolLook } from '@/features/university/api';
import type { PieceInfo, TurnInfo, YutResult } from '../protocol';
import type { RecordState } from '../record/recordApi';
import { initialGameState, type GameState } from '../reducer';
import { STEP_MS } from '../board/useMoveReplay';
import { GameView } from './GameView';
import { STAMP_MS } from './useCaptureStamp';
import { TOSS_MS } from './useCapToss';
import { READ_MS, ROLL_MS } from './useThrowShow';

const hanul: SchoolLook = {
  name: '한울대학교',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: null,
};
const saebit: SchoolLook = {
  name: '새빛대학교',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};

const on = (id: number, node: number): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const finished = (id: number): PieceInfo => ({ id, state: 'FINISHED', node: null });
const start = () => [0, 1, 2, 3].map(waiting);
const turn = (throwsLeft: number, pending: YutResult[] = []): TurnInfo => ({
  pending,
  throwsLeft,
  bonusThrows: 0,
});

function state(over: Partial<GameState> = {}): GameState {
  return {
    ...initialGameState('g1'),
    phase: 'playing',
    seq: 5,
    mySeat: 0,
    currentSeat: 0,
    turn: turn(1),
    sides: [start(), start()],
    connected: [true, true],
    ...over,
  };
}

function view(game: GameState, props: Partial<React.ComponentProps<typeof GameView>> = {}) {
  const onThrow = vi.fn();
  const onMove = vi.fn();
  const onEmote = vi.fn(() => true);
  const ui = (g: GameState, p: Partial<React.ComponentProps<typeof GameView>> = {}) => (
    <MemoryRouter>
      <GameView
        game={g}
        looks={[hanul, saebit]}
        record={{ status: 'idle', record: null }}
        schoolStanding={{ status: 'idle', standing: null, minGames: null }}
        awaiting={false}
        onThrow={onThrow}
        onMove={onMove}
        onEmote={onEmote}
        {...p}
      />
    </MemoryRouter>
  );
  const result = render(ui(game, props));
  return {
    ...result,
    onThrow,
    onMove,
    onEmote,
    update: (g: GameState, p: Partial<React.ComponentProps<typeof GameView>> = {}) =>
      result.rerender(ui(g, p)),
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('GameView: 던지기', () => {
  it('내 차례의 던지기 단계에서 버튼을 누르면 던진다', () => {
    const { onThrow } = view(state());

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(onThrow).toHaveBeenCalledTimes(1);
    expect(screen.getByText('내 차례예요')).toBeInTheDocument();
  });

  it('방송을 기다리는 중·상대 차례·끝난 판에서는 던질 수 없다', () => {
    const waitingView = view(state(), { awaiting: true });
    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));
    expect(waitingView.onThrow).not.toHaveBeenCalled();
    waitingView.unmount();

    const theirs = view(state({ currentSeat: 1 }));
    expect(screen.getByRole('button', { name: '윷 던지기' })).toBeDisabled();
    expect(screen.getByText('상대 차례예요')).toBeInTheDocument();
    theirs.unmount();

    view(state({ phase: 'over', winnerSeat: 1, endReason: 'COMPLETED' }));
    expect(screen.queryByRole('button', { name: '윷 던지기' })).toBeNull();
  });
});

describe('GameView: 결과 고르기와 말 누르기', () => {
  const mid = () =>
    state({
      turn: turn(0, ['DO', 'MO']),
      sides: [[on(0, 7), on(1, 7), on(2, 9), waiting(3)], start()],
    });

  it('결과를 고르기 전에는 말이 눌리지 않고, 고르면 후보 말이 눌려 그 결과로 움직인다', () => {
    const { onMove } = view(mid());
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: '도 ×1' }));
    fireEvent.click(screen.getByRole('button', { name: '내 말 2개, 7번 칸, 눌러서 움직이기' }));

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });

  it('입학 대기 말도 새 말 올리기로 움직일 수 있다', () => {
    const { onMove } = view(mid());

    fireEvent.click(screen.getByRole('button', { name: '모 ×1' }));
    fireEvent.click(screen.getByRole('button', { name: '새 말 올리기' }));

    expect(onMove).toHaveBeenCalledWith('MO', 3);
  });

  it('고른 결과가 방송으로 쌓인 결과에서 사라지면 선택이 풀린다', () => {
    const { update } = view(mid());
    fireEvent.click(screen.getByRole('button', { name: '도 ×1' }));
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ }).length).toBeGreaterThan(0);

    update({ ...mid(), seq: 6, turn: turn(0, ['MO']) });

    // 남은 결과가 모 하나뿐이라 선택은 그 하나로 자동이다. 사라진 도는 더 이상 고른 것이 아니다.
    expect(screen.queryByRole('button', { name: '도 ×1' })).toBeNull();
    expect(screen.getByRole('button', { name: '모 ×1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('고른 결과가 사라지고 종류가 둘 이상 남으면 다시 고르게 한다', () => {
    const three = () =>
      state({
        turn: turn(0, ['DO', 'GAE', 'MO']),
        sides: [[on(0, 7), on(1, 9), waiting(2), waiting(3)], start()],
      });
    const { update } = view(three());
    fireEvent.click(screen.getByRole('button', { name: '도 ×1' }));
    expect(screen.getByRole('button', { name: '도 ×1' })).toHaveAttribute('aria-pressed', 'true');

    update({ ...three(), seq: 6, turn: turn(0, ['GAE', 'MO']) });

    expect(screen.getByRole('button', { name: '개 ×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '모 ×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(0);
  });

  it('앞 차례에 고른 결과는 다음 행동(다른 판 번호)에서 이어지지 않는다', () => {
    const turnOf = (pending: YutResult[]) => ({
      ...state({
        turn: turn(0, pending),
        sides: [[on(0, 7), on(1, 9), waiting(2), waiting(3)], start()],
      }),
    });
    const { update } = view(turnOf(['DO', 'GAE']));
    fireEvent.click(screen.getByRole('button', { name: '개 ×1' }));
    expect(screen.getByRole('button', { name: '개 ×1' })).toHaveAttribute('aria-pressed', 'true');

    // 개를 쓴 뒤 다음 차례에 개·윷이 쌓였다(판 번호가 올랐다).
    update({ ...turnOf(['GAE', 'YUT']), seq: 9 });

    expect(screen.getByRole('button', { name: '개 ×1' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(0);
  });

  it('방송을 기다리는 중이거나 상대 차례면 말이 눌리지 않는다', () => {
    const waitingView = view(mid(), { awaiting: true });
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(0);
    waitingView.unmount();

    view({ ...mid(), currentSeat: 1 });
    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(0);
  });

  it('빽도인데 판 위에 말이 없으면 눌릴 말도 보낼 것도 없다', () => {
    const { onMove } = view(state({ turn: turn(0, ['BACK_DO']) }));

    expect(screen.queryAllByRole('button', { name: /눌러서 움직이기|새 말 올리기/ })).toHaveLength(
      0,
    );
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe('GameView: 한 번에 보내기', () => {
  const single = (over: Partial<GameState> = {}) =>
    state({
      turn: turn(0, ['DO']),
      sides: [[on(0, 7), finished(1), finished(2), finished(3)], start()],
      ...over,
    });

  it('종류가 하나이고 후보가 하나면 바로 보낸다', () => {
    const { onMove } = view(single());

    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });

  it('같은 결과가 둘이어도 종류는 하나라 바로 보낸다', () => {
    const { onMove } = view(single({ turn: turn(0, ['DO', 'DO']) }));

    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });

  it('같은 판 번호에서는 다시 그려도 StrictMode에서도 한 번만 보낸다', () => {
    const onMove = vi.fn();
    const ui = (
      <StrictMode>
        <MemoryRouter>
          <GameView
            game={single()}
            looks={[hanul, saebit]}
            record={{ status: 'idle', record: null }}
            schoolStanding={{ status: 'idle', standing: null, minGames: null }}
            awaiting={false}
            onThrow={vi.fn()}
            onMove={onMove}
            onEmote={() => true}
          />
        </MemoryRouter>
      </StrictMode>
    );
    const { rerender } = render(ui);
    rerender(ui);

    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('판 번호가 바뀌어 조건이 다시 맞으면 다시 보낼 수 있다', () => {
    const { onMove, update } = view(single());

    update(single({ seq: 6 }));

    expect(onMove).toHaveBeenCalledTimes(2);
  });

  it('방송을 기다리는 중·상대 차례·끝난 판이면 보내지 않는다', () => {
    const waitingView = view(single(), { awaiting: true });
    expect(waitingView.onMove).not.toHaveBeenCalled();
    waitingView.unmount();

    const theirs = view(single({ currentSeat: 1 }));
    expect(theirs.onMove).not.toHaveBeenCalled();
    theirs.unmount();

    const over = view(single({ phase: 'over', winnerSeat: 1, endReason: 'COMPLETED' }));
    expect(over.onMove).not.toHaveBeenCalled();
  });

  it('결과 종류가 둘이면 후보가 하나여도 고른 뒤 말을 눌러야 보낸다', () => {
    const { onMove } = view(
      state({
        turn: turn(0, ['DO', 'MO']),
        sides: [[on(0, 7), finished(1), finished(2), finished(3)], start()],
      }),
    );
    expect(onMove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '도 ×1' }));
    expect(onMove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '내 말 1개, 7번 칸, 눌러서 움직이기' }));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });

  it('후보가 둘이면 보내지 않고 눌러서 고르게 한다', () => {
    const { onMove } = view(
      state({
        turn: turn(0, ['DO']),
        sides: [[on(0, 7), on(1, 9), finished(2), finished(3)], start()],
      }),
    );

    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: /눌러서 움직이기/ })).toHaveLength(2);
  });

  it('보낸 뒤 방송이 늦어 다시 눌러야 할 때를 위해, 방송을 기다리지 않는 상태에서는 말을 눌러도 보낼 수 있다', () => {
    const { onMove } = view(
      state({
        turn: turn(0, ['DO']),
        sides: [[on(0, 7), on(1, 9), finished(2), finished(3)], start()],
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: '내 말 1개, 9번 칸, 눌러서 움직이기' }));

    expect(onMove).toHaveBeenCalledWith('DO', 1);
  });
});

describe('GameView: 알림과 시간', () => {
  it('상대가 연결을 잃으면 알리고 기권까지 시간을 보인다', () => {
    view(state({ connected: [true, false], graceDeadlines: [null, 30_000] }));

    expect(screen.getByText('상대가 연결을 잃었어요')).toBeInTheDocument();
    expect(screen.getByText('30초 뒤 기권')).toBeInTheDocument();
  });

  it('내가 연결을 잃은 표시는 상대 알림으로 보이지 않는다', () => {
    view(state({ connected: [false, true] }));

    expect(screen.queryByText(/상대가 연결을 잃었어요/)).toBeNull();
  });

  it('서버가 시간 초과로 대신 진행했으면 알린다', () => {
    view(state({ lastAction: { seq: 5, auto: true, events: [] } }));

    expect(screen.getByText('시간 초과로 자동 진행됐어요')).toBeInTheDocument();
  });

  it('남은 시간은 마감과 시계 차이로 계산되어 줄어든다', () => {
    view(state({ deadline: 20_000, clockOffset: 5_000 }));
    expect(screen.getByText('남은 시간 15초')).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(3_000));

    expect(screen.getByText('남은 시간 12초')).toBeInTheDocument();
  });

  it('마감이 없으면(null) 남은 시간을 보이지 않는다', () => {
    view(state({ deadline: null }));

    expect(screen.queryByText(/남은 시간/)).toBeNull();
  });
});

describe('GameView: 끝난 판', () => {
  const over = (over: Partial<GameState>) =>
    state({ phase: 'over', winnerSeat: 0, endReason: 'COMPLETED', ...over });

  it('이겼는지 졌는지와 이유, 로비 링크를 보인다', () => {
    const won = view(over({}));
    expect(screen.getByText('이겼어요')).toBeInTheDocument();
    expect(screen.getByText('졸업 완주')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로비로' })).toHaveAttribute('href', paths.lobby);
    won.unmount();

    const lost = view(over({ winnerSeat: 1, endReason: 'IDLE_FORFEIT' }));
    expect(screen.getByText('졌어요')).toBeInTheDocument();
    expect(screen.getByText('시간 초과 기권')).toBeInTheDocument();
    lost.unmount();

    view(over({ endReason: 'ABSENT_FORFEIT' }));
    expect(screen.getByText('연결 끊김 기권')).toBeInTheDocument();
  });

  it('결과 카드에 학교 순위 상태를 그대로 넘긴다', () => {
    const counted: RecordState = {
      status: 'ready',
      record: {
        mode: 'QUICK',
        mySeat: 0,
        players: [
          {
            seat: 0,
            nickname: 'a',
            university: null,
            finishedPieces: 4,
            mmrDelta: 12,
            schoolCounted: true,
          },
        ],
      },
    };

    view(over({ winnerSeat: 0 }), {
      record: counted,
      schoolStanding: { status: 'loading', standing: null, minGames: null },
    });

    expect(screen.getByLabelText('학교 점수')).toHaveTextContent('학교 순위를 불러오는 중이에요');
  });

  it('결과 카드에 기록 상태를 그대로 넘긴다', () => {
    view(over({}), { record: { status: 'loading', record: null } });

    expect(screen.getByRole('status')).toHaveTextContent('점수를 계산하는 중이에요');
  });

  it('끝난 판에서는 시간을 세는 타이머를 만들지 않는다', () => {
    view(over({ deadline: 20_000, graceDeadlines: [null, null] }));

    expect(vi.getTimerCount()).toBe(0);
  });

  it('남은 시간과 차례 알림은 끝난 판에서 보이지 않는다', () => {
    view(over({ deadline: 20_000, connected: [true, false], graceDeadlines: [null, 30_000] }));

    expect(screen.queryByText(/남은 시간/)).toBeNull();
    expect(screen.queryByText(/연결을 잃었어요/)).toBeNull();
  });
});

describe('GameView: 데이터가 덜 온 경우', () => {
  it('내 자리를 모르면 던질 수도 눌릴 말도 없고 오류도 없다', () => {
    const { onMove } = view(state({ mySeat: null, currentSeat: null, turn: turn(0, ['DO']) }));

    expect(screen.queryByText('내 차례예요')).toBeNull();
    expect(screen.queryByText('상대 차례예요')).toBeNull();
    expect(onMove).not.toHaveBeenCalled();
  });

  it('학교 정보가 없어도 판을 그린다', () => {
    view(state(), { looks: [null, null] });

    expect(screen.getByRole('group', { name: '말판' })).toBeInTheDocument();
  });
});

describe('GameView: 이모티콘', () => {
  const sent = (emote: 'GG' | 'NICE' | 'OOPS') => ({ emote, receivedAt: Date.now() });
  const bubbles = () => ({
    theirs: document.querySelector('output.ub-emote--theirs') as HTMLElement | null,
    mine: document.querySelector('output.ub-emote--mine') as HTMLElement | null,
  });

  it('상대 이모티콘은 상대 말풍선에, 내 것은 내 말풍선에 보이고 내 자리가 바뀌면 반대가 된다', () => {
    const first = view(state({ mySeat: 0, emotes: [sent('NICE'), sent('GG')] }));
    expect(bubbles().theirs).toHaveTextContent('수고했어요');
    expect(bubbles().mine).toHaveTextContent('멋져요');
    first.unmount();

    view(state({ mySeat: 1, emotes: [sent('NICE'), sent('GG')] }));
    expect(bubbles().theirs).toHaveTextContent('멋져요');
    expect(bubbles().mine).toHaveTextContent('수고했어요');
  });

  it('위에서 아래로 상대 말풍선, 말판, 내 말풍선, 던지기, 이모티콘 순서다', () => {
    view(state({ emotes: [sent('NICE'), sent('GG')] }));
    const order = [
      bubbles().theirs,
      document.querySelector('svg'),
      bubbles().mine,
      screen.getByRole('button', { name: '윷 던지기' }),
      screen.getByRole('button', { name: '이모티콘' }),
    ] as Node[];

    order.slice(1).forEach((node, index) => {
      expect(
        order[index].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  it('칩을 펼쳐도 던지기 버튼이 그대로 눌린다', () => {
    const { onThrow } = view(state());
    fireEvent.click(screen.getByRole('button', { name: '이모티콘' }));

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(onThrow).toHaveBeenCalledTimes(1);
  });

  it('내 차례가 아니어도 이모티콘을 보낼 수 있고, 누른 칩의 코드로 보낸다', () => {
    const { onEmote } = view(state({ currentSeat: 1 }));

    fireEvent.click(screen.getByRole('button', { name: '이모티콘' }));
    fireEvent.click(screen.getByRole('button', { name: '아차' }));

    expect(onEmote).toHaveBeenCalledWith('OOPS');
  });

  it('끝난 판에는 이모티콘 버튼도 말풍선도 없다', () => {
    view(
      state({
        phase: 'over',
        winnerSeat: 1,
        endReason: 'COMPLETED',
        emotes: [sent('NICE'), sent('GG')],
      }),
    );

    expect(screen.queryByRole('button', { name: '이모티콘' })).toBeNull();
    expect(document.querySelector('.ub-emote')).toBeNull();
  });

  it('내 자리를 모르면 말풍선은 그리지 않고 오류도 없다', () => {
    view(state({ mySeat: null, currentSeat: null, emotes: [sent('NICE'), sent('GG')] }));

    expect(document.querySelector('.ub-emote')).toBeNull();
  });
});

describe('GameView: 이동 연출', () => {
  const moved = (
    seq: number,
    seat: number,
    pieceIds: number[],
    from: number,
    path: number[],
  ): GameState['lastAction'] => ({
    seq,
    auto: false,
    events: [
      {
        type: 'MOVED',
        seat,
        step: {
          pieceIds,
          result: 'GAE',
          from,
          path,
          to: path.at(-1) ?? null,
          finished: false,
          returnedToWaiting: false,
          stackedWith: [],
        },
        turn: turn(1),
      },
    ],
  });
  const tick = () => act(() => vi.advanceTimersByTime(STEP_MS));
  const movingPiece = () => screen.queryByRole('img', { name: /이동 중/ });
  const sides = (...mine: PieceInfo[]): PieceInfo[][] => [
    start().map((piece) => mine.find((p) => p.id === piece.id) ?? piece),
    start(),
  ];

  it('이동이 오면 같은 말 요소가 칸을 따라가고 도착하면 제자리 말이 된다', () => {
    const { update } = view(state({ sides: sides(on(0, 3)) }));

    update(state({ seq: 6, sides: sides(on(0, 5)), lastAction: moved(6, 0, [0], 3, [4, 5]) }));

    const piece = movingPiece();
    expect(piece).not.toBeNull();
    const seen = [piece!.style.transform];
    tick();
    expect(movingPiece()).toBe(piece);
    seen.push(piece!.style.transform);
    tick();
    expect(movingPiece()).toBe(piece);
    seen.push(piece!.style.transform);
    expect(new Set(seen).size).toBe(3);
    tick();
    expect(movingPiece()).toBeNull();
    expect(screen.getByRole('img', { name: /^내 말 1개/ })).toBeInTheDocument();
  });

  it('움직이는 동안 다른 말은 눌리고, 움직인 말은 도착한 뒤에 눌린다', () => {
    const { update } = view(state({ sides: sides(on(0, 3), on(1, 11)) }));
    const pickable = () => screen.queryAllByRole('button', { name: /눌러서 움직이기/ });

    update(
      state({
        seq: 6,
        turn: turn(0, ['DO', 'GAE']),
        sides: sides(on(0, 5), on(1, 11)),
        lastAction: moved(6, 0, [0], 3, [4, 5]),
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /^도/ }));

    // 서 있는 말(node 11)과 대기석만 눌린다.
    expect(movingPiece()).not.toBeNull();
    const during = pickable().length;
    tick();
    tick();
    tick();
    expect(movingPiece()).toBeNull();
    expect(pickable()).toHaveLength(during + 1);
  });

  it('잡힌 내 말이 아직 보이는 동안에는 눌리지 않는다', () => {
    const before = [sides(on(0, 7), on(1, 11))[0], sides(on(0, 4))[0]];
    const after = [sides(on(1, 11))[0], sides(on(0, 7))[0]];
    const { update } = view(state({ currentSeat: 1, sides: before }));

    update(
      state({
        seq: 6,
        turn: turn(0, ['DO']),
        sides: after,
        lastAction: moved(6, 1, [0], 4, [5, 6, 7]),
      }),
    );

    expect(movingPiece()).not.toBeNull();
    const buttons = screen.getAllByRole('button', { name: /눌러서 움직이기/ });
    // 서 있는 내 말(node 11)만 눌린다. 아직 7에 보이는 잡힌 말은 눌리지 않는다.
    expect(buttons).toHaveLength(1);
    expect(screen.getByRole('img', { name: /^내 말 1개/ })).toBeInTheDocument();
  });

  // 잡혔거나 빽도로 돌아오는 말이 가장 작은 대기 번호라도, 대기석에 보이는 말로 새 말을 올릴 수 있어야 한다.
  it('잡힌 말이 돌아오는 동안에도 새 말을 올릴 수 있다', () => {
    const before = [sides(on(0, 7), on(1, 11))[0], sides(on(0, 4))[0]];
    const after = [sides(on(1, 11))[0], sides(on(0, 7))[0]];
    const { update, onMove } = view(state({ currentSeat: 1, sides: before }));

    update(
      state({
        seq: 6,
        turn: turn(0, ['DO']),
        sides: after,
        lastAction: moved(6, 1, [0], 4, [5, 6, 7]),
      }),
    );

    expect(movingPiece()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /새 말 올리기/ }));
    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });

  it('빽도로 말이 돌아가는 동안에도 새 말을 올릴 수 있다', () => {
    const { update, onMove } = view(state({ sides: sides(on(0, 1), on(1, 11)) }));

    update(
      state({
        seq: 6,
        turn: turn(0, ['DO']),
        sides: sides(on(1, 11)),
        lastAction: moved(6, 0, [0], 1, [0]),
      }),
    );

    expect(movingPiece()).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /새 말 올리기/ }));
    expect(onMove).toHaveBeenCalledWith('DO', 0);
  });
});

describe('GameView: 던지기 연출', () => {
  const thrown = (
    seq: number,
    seat: number,
    result: YutResult,
    after: TurnInfo,
    extra: NonNullable<GameState['lastAction']>['events'] = [],
  ): GameState['lastAction'] => ({
    seq,
    auto: false,
    events: [{ type: 'THROWN', seat, result, turn: after }, ...extra],
  });
  const land = () => act(() => vi.advanceTimersByTime(ROLL_MS));
  const throwButton = () => screen.getByRole('button', { name: /윷 던지기/ });
  const pickable = () => screen.queryAllByRole('button', { name: /눌러서 움직이기|새 말 올리기/ });

  it('굴러가는 동안 버튼과 칩이 잠기고, 방금 결과는 멈춘 뒤에 나타난다', () => {
    const { update } = view(state({ seq: 6, turn: turn(1, ['YUT']) }));
    const after = turn(0, ['YUT', 'DO']);

    update(state({ seq: 7, turn: after, lastAction: thrown(7, 0, 'DO', after) }));

    expect(screen.queryByRole('button', { name: '도 ×1' })).toBeNull();
    expect(screen.getByRole('button', { name: '윷 ×1' })).toBeDisabled();
    expect(throwButton()).toBeDisabled();
    expect(pickable()).toHaveLength(0);
    land();
    expect(screen.getByRole('button', { name: '도 ×1' })).toBeEnabled();
    expect(screen.getByText('내 결과: 도, 출석 체크')).toBeInTheDocument();
  });

  it('자동 이동은 윷가락이 멈추고 결과를 읽을 시간을 준 뒤에 보낸다', () => {
    const sides = [[on(0, 3), finished(1), finished(2), finished(3)], start()];
    const { update, onMove } = view(state({ sides }));
    const after = turn(0, ['GAE']);

    update(state({ seq: 6, sides, turn: after, lastAction: thrown(6, 0, 'GAE', after) }));

    expect(onMove).not.toHaveBeenCalled();
    land();
    // 멈추자마자 움직이면 결과 카드가 바로 사라져 읽을 수 없다.
    expect(onMove).not.toHaveBeenCalled();
    expect(screen.getByText('개 · 과제 제출')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(READ_MS));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith('GAE', 0);
  });

  it('버려진 빽도로 차례가 넘어와도 상대 결과를 보이고, 내 던지기는 멈춘 뒤 풀린다', () => {
    const { update } = view(state({ currentSeat: 1 }));

    update(
      state({
        seq: 6,
        currentSeat: 0,
        lastAction: thrown(6, 1, 'BACK_DO', turn(0), [{ type: 'TURN_CHANGED', seat: 0 }]),
      }),
    );

    expect(throwButton()).toBeDisabled();
    land();
    expect(screen.getByText('상대 결과: 빽도, 재수강, 쓸 수 있는 말이 없어요')).toBeInTheDocument();
    expect(throwButton()).toBeEnabled();
  });

  it('키보드로 던져도 잠금이 끝난 뒤 초점이 조작 영역에 남는다', () => {
    const { update } = view(state());
    act(() => throwButton().focus());
    const after = turn(0, ['DO', 'MO']);
    const landed = state({ seq: 6, turn: after, lastAction: thrown(6, 0, 'MO', after) });

    update(state(), { awaiting: true });
    update(landed);
    expect(document.activeElement).not.toBe(document.body);
    land();

    const controls = screen.getByRole('group', { name: '조작' });
    expect(controls.contains(document.activeElement)).toBe(true);
  });

  it('상대가 던지는 동안 내 던지기 버튼은 처리 중으로 보이지 않는다', () => {
    const { update } = view(state({ currentSeat: 1 }));
    const after = turn(0, ['GAE']);

    update(state({ seq: 6, currentSeat: 1, turn: after, lastAction: thrown(6, 1, 'GAE', after) }));

    expect(throwButton()).toBeDisabled();
    expect(throwButton()).not.toHaveAttribute('aria-busy');
  });

  it('상대가 바로 움직여도 상대 결과가 보이고, 지난 던지기 때문에 버튼이 생기지 않는다', () => {
    const { update } = view(state({ currentSeat: 1 }));
    const after = turn(0, ['GAE', 'MO']);
    update(state({ seq: 6, currentSeat: 1, turn: after, lastAction: thrown(6, 1, 'GAE', after) }));

    update(
      state({
        seq: 7,
        currentSeat: 1,
        turn: turn(0, ['MO']),
        lastAction: {
          seq: 7,
          auto: false,
          events: [
            {
              type: 'MOVED',
              seat: 1,
              step: {
                pieceIds: [0],
                result: 'GAE',
                from: 0,
                path: [1, 2],
                to: 2,
                finished: false,
                returnedToWaiting: false,
                stackedWith: [],
              },
              turn: turn(0, ['MO']),
            },
          ],
        },
      }),
    );

    expect(screen.queryByRole('button', { name: /윷 던지기/ })).toBeNull();
    land();
    expect(screen.getByText('상대 결과: 개, 과제 제출')).toBeInTheDocument();
  });

  it('판이 끝나면 연출 층이 없다', () => {
    const { container } = view(state({ phase: 'over', winnerSeat: 1, endReason: 'COMPLETED' }));

    expect(container.querySelector('.ub-throw')).toBeNull();
  });
});

describe('GameView: 진급 배너', () => {
  const TEXT = '1학년 수료, 2학년 진급';
  // 말 하나가 칸 19에서 참먹이를 지나 들어오는 행동.
  const arrive = (
    seq: number,
    seat: number,
    count: number,
  ): NonNullable<GameState['lastAction']> => ({
    seq,
    auto: false,
    events: [
      {
        type: 'MOVED',
        seat,
        step: {
          pieceIds: [count - 1],
          result: 'GAE',
          from: 19,
          path: [0],
          to: null,
          finished: true,
          returnedToWaiting: false,
          stackedWith: [],
        },
        turn: turn(1),
      },
      {
        type: 'GRADE_UP',
        seat,
        finishedCount: count,
        grade: Math.min(count + 1, 4),
        graduated: count === 4,
      },
    ],
  });
  // 그 편은 앞 번호들이 이미 들어왔고, 마지막 하나가 칸 19에 있거나(before) 들어갔다(after).
  const sidesOf = (seat: number, count: number, done: boolean): PieceInfo[][] => {
    const side = start().map((piece) => {
      if (piece.id < count - 1) {
        return finished(piece.id);
      }
      if (piece.id === count - 1) {
        return done ? finished(piece.id) : on(piece.id, 19);
      }
      return piece;
    });
    return seat === 0 ? [side, start()] : [start(), side];
  };
  const finish = (seat: number, count: number, over: Partial<GameState> = {}) => {
    const screenView = view(state({ currentSeat: seat, sides: sidesOf(seat, count, false) }));
    screenView.update(
      state({
        seq: 6,
        currentSeat: seat,
        sides: sidesOf(seat, count, true),
        lastAction: arrive(6, seat, count),
        ...over,
      }),
    );
    return screenView;
  };
  // 길(19 → 0)을 다 밟는다.
  const walk = () => {
    act(() => vi.advanceTimersByTime(STEP_MS));
    act(() => vi.advanceTimersByTime(STEP_MS));
  };
  const card = () => document.querySelector('.ub-grade');

  it('말이 참먹이까지 간 뒤에 배너가 뜬다', () => {
    finish(0, 1);

    expect(screen.queryByText(TEXT)).toBeNull();
    walk();

    expect(screen.getByText(TEXT)).toBeInTheDocument();
    expect(card()).toHaveTextContent('1학년 수료2학년 진급');
  });

  // 완주 뒤 남은 결과를 바로 쓰면(자동 이동·상대의 연속 이동) 다음 이동이 대기열에 쌓인다. 배너는 들어온 말에 맞춰야 한다.
  it('다음 말이 곧바로 움직여도 들어온 말이 도착하는 때에 뜬다', () => {
    const { update } = finish(0, 1);
    const after = sidesOf(0, 1, true);
    after[0][1] = on(1, 3);

    update(
      state({
        seq: 7,
        sides: after,
        lastAction: {
          seq: 7,
          auto: false,
          events: [
            {
              type: 'MOVED',
              seat: 0,
              step: {
                pieceIds: [1],
                result: 'GEOL',
                from: 0,
                path: [1, 2, 3],
                to: 3,
                finished: false,
                returnedToWaiting: false,
                stackedWith: [],
              },
              turn: turn(1),
            },
          ],
        },
      }),
    );
    expect(card()).toBeNull();
    walk();

    expect(screen.getByRole('img', { name: /이동 중/ })).toBeInTheDocument();
    expect(screen.getByText(TEXT)).toBeInTheDocument();
  });

  it('상대 말이 들어오면 상대 학교 심볼과 "상대 1학년 수료"를 보인다', () => {
    finish(1, 1);
    walk();

    expect(screen.getByText(`상대 ${TEXT}`)).toBeInTheDocument();
    expect(card()).toHaveTextContent('새');
  });

  it('4번째 말로 판이 끝나면 배너가 없다', () => {
    finish(0, 4, { phase: 'over', winnerSeat: 0, endReason: 'COMPLETED' });
    walk();

    expect(card()).toBeNull();
  });

  it('배너가 뜬 동안에도 윷 던지기 버튼이 눌린다', () => {
    const { onThrow } = finish(0, 1);
    walk();

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(card()).not.toBeNull();
    expect(onThrow).toHaveBeenCalledTimes(1);
  });

  it('다음 던지기의 윷 카드와 함께 보인다', () => {
    const { update } = finish(0, 1);
    walk();

    update(
      state({
        seq: 7,
        sides: sidesOf(0, 1, true),
        turn: turn(0, ['GAE']),
        lastAction: {
          seq: 7,
          auto: false,
          events: [{ type: 'THROWN', seat: 0, result: 'GAE', turn: turn(0, ['GAE']) }],
        },
      }),
    );

    expect(card()).not.toBeNull();
    expect(document.querySelector('.ub-throw__card')).not.toBeNull();
  });
});

describe('GameView: 휴학계 도장', () => {
  const TEXT = '상대 말 1개 휴학';
  // 칸 1의 내 말이 칸 2의 상대 말을 잡는다.
  const sidesAt = (done: boolean): PieceInfo[][] => [
    [on(0, done ? 2 : 1), ...start().slice(1)],
    [done ? waiting(0) : on(0, 2), ...start().slice(1)],
  ];
  const captured = () => {
    const screenView = view(state({ sides: sidesAt(false) }));
    screenView.update(
      state({
        seq: 6,
        sides: sidesAt(true),
        lastAction: {
          seq: 6,
          auto: false,
          events: [
            {
              type: 'MOVED',
              seat: 0,
              step: {
                pieceIds: [0],
                result: 'DO',
                from: 1,
                path: [2],
                to: 2,
                finished: false,
                returnedToWaiting: false,
                stackedWith: [],
              },
              turn: turn(1),
            },
            { type: 'CAPTURED', seat: 0, capturedSeat: 1, pieceIds: [0], node: 2 },
          ],
        },
      }),
    );
    return screenView;
  };
  const walk = () => {
    act(() => vi.advanceTimersByTime(STEP_MS));
    act(() => vi.advanceTimersByTime(STEP_MS));
  };
  const stamp = () => document.querySelector('.ub-stamp');

  it('잡는 말이 도착한 뒤에 도장이 뜬다. 그 전에는 잡힐 말이 판에 있다', () => {
    captured();

    expect(stamp()).toBeNull();
    expect(screen.getByRole('img', { name: /^상대 말 1개, (?!이동)/ })).toBeInTheDocument();

    walk();

    expect(stamp()).not.toBeNull();
    expect(screen.getByText(TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^상대 말/ })).toBeNull();
  });

  it('잡은 뒤 바로 던져도 도장이 남고, 1.2초 뒤 사라진다', () => {
    const { update } = captured();
    walk();

    update(
      state({
        seq: 7,
        sides: sidesAt(true),
        lastAction: {
          seq: 7,
          auto: false,
          events: [{ type: 'THROWN', seat: 0, result: 'GAE', turn: turn(0, ['GAE']) }],
        },
      }),
    );
    expect(stamp()).not.toBeNull();
    act(() => vi.advanceTimersByTime(STAMP_MS));

    expect(stamp()).toBeNull();
  });

  it('판이 끝나면 치운다', () => {
    const { update } = captured();
    walk();

    update(
      state({
        seq: 7,
        sides: sidesAt(true),
        phase: 'over',
        winnerSeat: 0,
        endReason: 'IDLE_FORFEIT',
        lastAction: {
          seq: 7,
          auto: false,
          events: [{ type: 'GAME_OVER', winnerSeat: 0, reason: 'IDLE_FORFEIT' }],
        },
      }),
    );

    expect(stamp()).toBeNull();
    expect(screen.queryByText(TEXT)).toBeNull();
  });
});

describe('GameView: 학사모 던지기', () => {
  // `winner` 편의 마지막 말이 칸 19에서 참먹이를 지나 들어와 판이 끝난다.
  const sidesAt = (winner: number, done: boolean): PieceInfo[][] => {
    const side = [finished(0), finished(1), finished(2), done ? finished(3) : on(3, 19)];
    return winner === 0 ? [side, start()] : [start(), side];
  };
  const ended = (winner: number) =>
    state({
      seq: 6,
      currentSeat: winner,
      phase: 'over',
      winnerSeat: winner,
      endReason: 'COMPLETED',
      sides: sidesAt(winner, true),
      lastAction: {
        seq: 6,
        auto: false,
        events: [
          {
            type: 'MOVED',
            seat: winner,
            step: {
              pieceIds: [3],
              result: 'GAE',
              from: 19,
              path: [0],
              to: null,
              finished: true,
              returnedToWaiting: false,
              stackedWith: [],
            },
            turn: turn(0),
          },
          { type: 'GRADE_UP', seat: winner, finishedCount: 4, grade: 4, graduated: true },
          { type: 'GAME_OVER', winnerSeat: winner, reason: 'COMPLETED' },
        ],
      },
    });
  const finish = (winner: number) => {
    const screenView = view(state({ currentSeat: winner, sides: sidesAt(winner, false) }));
    screenView.update(ended(winner));
    return screenView;
  };
  const walk = () => {
    act(() => vi.advanceTimersByTime(STEP_MS));
    act(() => vi.advanceTimersByTime(STEP_MS));
  };
  const caps = () => document.querySelector<HTMLElement>('.ub-caps');

  it('내가 졸업하면 마지막 말이 도착한 뒤 내 학교 색 술로 던지고, 2초 뒤 치운다', () => {
    finish(0);
    expect(caps()).toBeNull();

    walk();

    expect(caps()?.style.getPropertyValue('--tassel')).toBe(hanul.primaryColor);
    expect(screen.getByRole('link', { name: '로비로' })).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(TOSS_MS));
    expect(caps()).toBeNull();
  });

  it('상대가 졸업한 화면에는 던지지 않는다', () => {
    finish(1);
    walk();

    expect(caps()).toBeNull();
  });

  it('끝난 판을 처음 그리면 던지지 않는다', () => {
    view(ended(0));
    walk();

    expect(caps()).toBeNull();
  });

  it('결과 카드가 다시 그려져도 다시 던지지 않는다', () => {
    const { update } = finish(0);
    walk();
    act(() => vi.advanceTimersByTime(TOSS_MS));

    update(ended(0), { record: { status: 'loading', record: null } });

    expect(caps()).toBeNull();
  });
});
