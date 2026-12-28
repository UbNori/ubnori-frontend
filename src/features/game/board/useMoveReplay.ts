/**
 * 말 이동 연출. 게임 상태는 늘 최신이고, 이 훅이 화면에 그릴 배치를 잠시 뒤에 따라가게 한다.
 * `MOVED`가 오면 말(업힌 묶음)이 지나는 칸을 하나씩 밟고, 그동안 나머지 말은 행동 전 배치에 둔다.
 * 그래서 잡히는 말·업히는 말·대기석 수가 도착할 때 함께 바뀐다. 규칙은 판정하지 않는다.
 */
import { useEffect, useState } from 'react';
import type { MoveStep, PieceInfo } from '../protocol';
import type { GameState } from '../reducer';

/** 한 칸을 건너는 시간(ms). `board.css`의 전환 시간과 같은 값이다. */
export const STEP_MS = 180;
/** 보여 주지 못한 이동(지금 것 포함)이 이보다 많아지면 모두 버리고 최신을 그린다. */
export const MAX_QUEUED = 3;

/** 지금 움직이는 말(업힌 묶음). `node`는 지금 밟은 칸이고 0(참먹이)일 수 있다. */
export interface MovingPiece {
  /** 한 번의 이동 동안 같다. 칸이 바뀌어도 같은 화면 요소로 남기는 데 쓴다. */
  key: string;
  /** 이 이동을 알린 행동 번호. 어느 이동까지 보여 줬는지 아는 데 쓴다. */
  seq: number;
  seat: number;
  pieceIds: number[];
  node: number;
}

/** 지나는 칸의 순서. 날기는 길에 담기지 않는 참먹이(0)까지 가서 끝난다. */
export function routeOf(step: MoveStep): number[] {
  const route = [step.from, ...step.path];
  return step.finished && route.at(-1) !== 0 ? [...route, 0] : route;
}

/**
 * 누를 수 있는 것을 정한다: 화면에서 누르는 말 번호 → 서버에 보낼 말 번호. `ids`는 서버 배치 기준의 후보다.
 * 판 위의 말은 보이는 자리와 서버 자리가 같을 때만 누를 수 있다(잡혔지만 아직 판에 보이는 말 등은 뺀다).
 * 입학 대기 말은 어느 것을 보내도 같으므로, 대기석에 보이는 말을 누르면 서버의 후보 번호를 보낸다.
 */
export function pickTargets(
  shown: PieceInfo[],
  real: PieceInfo[],
  ids: number[],
): Map<number, number> {
  // 대기석은 대기 말 가운데 가장 작은 번호를 누르게 한다(`BoardView`).
  const inTray = shown
    .filter((piece) => piece.state === 'WAITING')
    .map((piece) => piece.id)
    .sort((a, b) => a - b)[0];
  const targets = new Map<number, number>();
  for (const id of ids) {
    const actual = real.find((piece) => piece.id === id);
    if (actual?.state === 'WAITING') {
      if (inTray !== undefined) {
        targets.set(inTray, id);
      }
      continue;
    }
    const seen = shown.find((piece) => piece.id === id);
    if (seen && seen.state === actual?.state && seen.node === actual.node) {
      targets.set(id, id);
    }
  }
  return targets;
}

interface Job {
  key: string;
  seq: number;
  seat: number;
  pieceIds: number[];
  route: number[];
  /** 이 이동 전의 배치. */
  before: PieceInfo[][];
}

interface ReplayState {
  seq: number;
  sides: PieceInfo[][];
  queue: Job[];
  /** 맨 앞 작업이 지금 있는 `route`의 위치. */
  at: number;
}

function motionAllowed(): boolean {
  return !document.hidden && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** 새 번호의 상태를 받아 보여 줄 이동을 정한다. */
function observe(
  state: ReplayState,
  sides: PieceInfo[][],
  seq: number,
  lastAction: GameState['lastAction'],
): ReplayState {
  const latest: ReplayState = { seq, sides, queue: [], at: 0 };
  // 바로 다음 행동이 아니면(스냅샷·건너뜀) 그 사이를 알 수 없으므로 최신을 그린다.
  if (seq !== state.seq + 1 || lastAction?.seq !== seq) {
    return latest;
  }
  const move = lastAction.events.find((event) => event.type === 'MOVED');
  if (!move) {
    return { ...state, seq, sides };
  }
  const job: Job = {
    key: `moving-${seq}`,
    seq,
    seat: move.seat,
    pieceIds: move.step.pieceIds,
    route: routeOf(move.step),
    before: state.sides,
  };
  const queue = [...state.queue, job];
  if (queue.length > MAX_QUEUED || !motionAllowed()) {
    return latest;
  }
  return { seq, sides, queue, at: state.queue.length === 0 ? 0 : state.at };
}

export function useMoveReplay(
  sides: PieceInfo[][],
  seq: number,
  lastAction: GameState['lastAction'],
): { sides: PieceInfo[][]; moving: MovingPiece | null } {
  const [state, setState] = useState<ReplayState>(() => ({ seq, sides, queue: [], at: 0 }));
  // 렌더 중에 받아야 최신 배치가 한 번 보였다가 되돌아가지 않는다.
  if (state.seq !== seq) {
    setState(observe(state, sides, seq, lastAction));
  }
  const job = state.queue[0];
  const at = state.at;

  useEffect(() => {
    if (!job) {
      return;
    }
    const timer = setTimeout(() => {
      setState((current) =>
        current.at < job.route.length - 1
          ? { ...current, at: current.at + 1 }
          : { ...current, queue: current.queue.slice(1), at: 0 },
      );
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [job, at]);

  if (!job) {
    return { sides, moving: null };
  }
  return {
    sides: job.before.map((side, seat) =>
      seat === job.seat ? side.filter((piece) => !job.pieceIds.includes(piece.id)) : side,
    ),
    moving: {
      key: job.key,
      seq: job.seq,
      seat: job.seat,
      pieceIds: job.pieceIds,
      node: job.route[at],
    },
  };
}
