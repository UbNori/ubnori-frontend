/**
 * 말이 도착한 뒤에 잠깐 보이는 연출의 때. 연출할 행동이 오면 받아 두었다가, 말이 칸을 다 밟고 도착한 뒤에 보인다.
 * 다음 던지기·이동이 치우지 않는다: 상대가 빨리 던지면 연출을 못 보게 된다.
 */
import { useEffect, useState } from 'react';
import type { GameEventMessage } from '../protocol';
import type { GameState } from '../reducer';

/** `key`는 연출할 행동의 번호다. */
type Cue<T> = T & { key: number };

interface State<T> {
  seq: number;
  /** 말이 도착하기를 기다리는 연출. */
  pending: Cue<T> | null;
  shown: Cue<T> | null;
}

/** 새 번호의 상태를 받아 보일 연출을 정한다. */
function observe<T extends object>(
  state: State<T>,
  seq: number,
  lastAction: GameState['lastAction'],
  read: (events: GameEventMessage[]) => T | null,
): State<T> {
  // 바로 다음 행동이 아니면(스냅샷·건너뜀) 그 사이를 알 수 없으므로 모두 치운다.
  if (seq !== state.seq + 1 || lastAction?.seq !== seq) {
    return { seq, pending: null, shown: null };
  }
  const found = read(lastAction.events);
  if (!found || document.hidden) {
    return { ...state, seq };
  }
  return { seq, pending: { ...found, key: seq }, shown: null };
}

export function useArrivalCue<T extends object>(
  seq: number,
  lastAction: GameState['lastAction'],
  /** 지금 화면에서 걷고 있는 이동의 행동 번호. 걷는 것이 없으면 null. */
  movingSeq: number | null,
  /** 보이는 시간(ms). */
  ms: number,
  /** 행동의 사건들에서 연출할 것을 읽는다. 없으면 null. */
  read: (events: GameEventMessage[]) => T | null,
): Cue<T> | null {
  const [state, setState] = useState<State<T>>(() => ({ seq, pending: null, shown: null }));
  // 번호를 받은 렌더에서는 올리지 않는다. 다음 렌더에야 이동 연출이 새 행동을 반영한다.
  if (state.seq !== seq) {
    setState(observe(state, seq, lastAction, read));
  } else if (state.pending && (movingSeq === null || movingSeq > state.pending.key)) {
    // 뒤에 쌓인 이동까지 기다리지 않는다: 그 말이 도착하면 바로 띄운다.
    setState({ seq, pending: null, shown: state.pending });
  }
  const key = state.shown?.key;

  useEffect(() => {
    if (key === undefined) {
      return;
    }
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, shown: null }));
    }, ms);
    return () => clearTimeout(timer);
  }, [key, ms]);

  return state.shown;
}
