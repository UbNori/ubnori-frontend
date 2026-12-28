/**
 * 진급 배너의 때. `GRADE_UP`이 오면 받아 두었다가, 말이 칸을 다 밟고 도착한 뒤에 잠깐 보인다.
 * 다음 던지기·이동이 치우지 않는다: 상대가 빨리 던지면 배너를 못 보게 된다.
 */
import { useEffect, useState } from 'react';
import type { GameState } from '../reducer';

/** 배너를 보이는 시간(ms). */
export const BANNER_MS = 1500;

export interface GradeBanner {
  /** 진급마다 다르다(행동 번호). */
  key: number;
  seat: number;
  /** 들어온 말 수(1~3). 네 번째는 판이 끝나 결과 화면이 뜬다. */
  finishedCount: number;
}

interface State {
  seq: number;
  /** 말이 도착하기를 기다리는 배너. */
  pending: GradeBanner | null;
  shown: GradeBanner | null;
}

/** 새 번호의 상태를 받아 띄울 배너를 정한다. */
function observe(state: State, seq: number, lastAction: GameState['lastAction']): State {
  // 바로 다음 행동이 아니면(스냅샷·건너뜀) 그 사이를 알 수 없으므로 모두 치운다.
  if (seq !== state.seq + 1 || lastAction?.seq !== seq) {
    return { seq, pending: null, shown: null };
  }
  // 업힌 말이 함께 들어오면 진급이 여럿이다. 마지막 학년 하나만 띄운다.
  const event = lastAction.events.findLast((item) => item.type === 'GRADE_UP');
  if (!event || event.finishedCount >= 4 || document.hidden) {
    return { ...state, seq };
  }
  return {
    seq,
    pending: { key: seq, seat: event.seat, finishedCount: event.finishedCount },
    shown: null,
  };
}

export function useGradeBanner(
  seq: number,
  lastAction: GameState['lastAction'],
  /** 지금 화면에서 걷고 있는 이동의 행동 번호. 걷는 것이 없으면 null. */
  movingSeq: number | null,
): GradeBanner | null {
  const [state, setState] = useState<State>(() => ({ seq, pending: null, shown: null }));
  // 번호를 받은 렌더에서는 올리지 않는다. 다음 렌더에야 이동 연출이 새 행동을 반영한다.
  if (state.seq !== seq) {
    setState(observe(state, seq, lastAction));
  } else if (state.pending && (movingSeq === null || movingSeq > state.pending.key)) {
    // 뒤에 쌓인 이동까지 기다리지 않는다: 들어온 말이 도착하면 바로 띄운다.
    setState({ seq, pending: null, shown: state.pending });
  }
  const key = state.shown?.key;

  useEffect(() => {
    if (key === undefined) {
      return;
    }
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, shown: null }));
    }, BANNER_MS);
    return () => clearTimeout(timer);
  }, [key]);

  return state.shown;
}
