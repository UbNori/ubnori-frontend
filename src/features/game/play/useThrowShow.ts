/**
 * 윷 던지기 연출의 때. `THROWN`이 오면 잠깐 굴리고(`rolling`) 결과를 보인 뒤 치운다. 게임 상태는 늘 최신이고,
 * 화면이 이 값을 보고 결과를 늦게 드러낸다.
 */
import { useEffect, useState } from 'react';
import type { YutResult } from '../protocol';
import type { GameState } from '../reducer';
import { stickFaces } from './yut';

/** 윷가락이 구르는 시간(ms). `play.css`의 애니메이션 시간과 같은 값이다. */
export const ROLL_MS = 600;
/** 멈춘 뒤 결과를 보이는 시간(ms). */
export const HOLD_MS = 1200;

export interface ThrowShow {
  /** 던지기마다 다르다(행동 번호). */
  key: number;
  seat: number;
  result: YutResult;
  /** 윷가락별 평평한 면 여부. */
  faces: boolean[];
  /** 쓸 수 있는 말이 없어 버려진 결과. */
  unusable: boolean;
}

interface State {
  seq: number;
  show: ThrowShow | null;
  rolling: boolean;
}

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** 새 번호의 상태를 받아 보일 던지기를 정한다. */
function observe(state: State, seq: number, lastAction: GameState['lastAction']): State {
  const idle: State = { seq, show: null, rolling: false };
  // 바로 다음 행동이 아니면(스냅샷·건너뜀) 방금 던진 것이 아니다.
  if (seq !== state.seq + 1 || lastAction?.seq !== seq || document.hidden) {
    return idle;
  }
  const event = lastAction.events.find((item) => item.type === 'THROWN');
  if (!event) {
    return idle;
  }
  return {
    seq,
    rolling: !reducedMotion(),
    show: {
      key: seq,
      seat: event.seat,
      result: event.result,
      faces: stickFaces(event.result, seq),
      unusable: !event.turn.pending.includes(event.result),
    },
  };
}

export function useThrowShow(
  seq: number,
  lastAction: GameState['lastAction'],
): { show: ThrowShow | null; rolling: boolean } {
  const [state, setState] = useState<State>(() => ({ seq, show: null, rolling: false }));
  // 렌더 중에 받아야, 결과가 먼저 드러나거나 자동 이동이 굴리기 전에 나가지 않는다.
  if (state.seq !== seq) {
    setState(observe(state, seq, lastAction));
  }
  const key = state.show?.key;
  const rolling = state.rolling;

  useEffect(() => {
    if (key === undefined) {
      return;
    }
    const timer = setTimeout(
      () => {
        setState((current) =>
          current.rolling ? { ...current, rolling: false } : { ...current, show: null },
        );
      },
      rolling ? ROLL_MS : HOLD_MS,
    );
    return () => clearTimeout(timer);
  }, [key, rolling]);

  return { show: state.show, rolling };
}
