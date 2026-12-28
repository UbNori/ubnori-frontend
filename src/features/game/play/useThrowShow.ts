/**
 * 윷 던지기 연출의 때. `THROWN`이 오면 잠깐 굴리고(`rolling`) 결과를 보인 뒤 치운다. 게임 상태는 늘 최신이고,
 * 화면이 이 값을 보고 결과를 늦게 드러낸다. 결과를 읽을 동안(`reading`)에는 자동 이동을 미룬다.
 */
import { useEffect, useState } from 'react';
import type { YutResult } from '../protocol';
import type { GameState } from '../reducer';
import { stickFaces } from './yut';

/** 윷가락이 구르는 시간(ms). `play.css`의 애니메이션 시간과 같은 값이다. */
export const ROLL_MS = 600;
/** 멈춘 뒤 결과를 보이는 시간(ms). */
export const HOLD_MS = 1200;
/** 그중 말을 저절로 움직이지 않는 시간(ms). 바로 움직이면 결과가 읽기 전에 사라진다. */
export const READ_MS = 800;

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
  reading: boolean;
  /** 결과를 읽는 중에 상대 말이 움직였다. 읽을 시간이 끝나면 치운다. */
  moved: boolean;
}

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** 새 번호의 상태를 받아 보일 던지기를 정한다. */
function observe(
  state: State,
  seq: number,
  lastAction: GameState['lastAction'],
  mySeat: number | null,
): State {
  const idle: State = { seq, show: null, rolling: false, reading: false, moved: false };
  // 바로 다음 행동이 아니면(스냅샷·건너뜀) 방금 던진 것이 아니다.
  if (seq !== state.seq + 1 || lastAction?.seq !== seq || document.hidden) {
    return idle;
  }
  const event = lastAction.events.find((item) => item.type === 'THROWN');
  if (!event) {
    // 이동이 왔으면 치운다. 다만 상대 결과는 읽을 시간이 끝날 때까지 둔다: 상대의 화면 설정(가려진 탭, 동작 줄이기)에
    // 따라 이동이 곧바로 따라와, 무엇을 던졌는지 보지 못할 수 있다.
    return state.show && state.show.seat !== mySeat && state.reading
      ? { ...state, seq, moved: true }
      : idle;
  }
  return {
    seq,
    rolling: !reducedMotion(),
    reading: true,
    moved: false,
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
  mySeat: number | null,
): { show: ThrowShow | null; rolling: boolean; reading: boolean } {
  const [state, setState] = useState<State>(() => ({
    seq,
    show: null,
    rolling: false,
    reading: false,
    moved: false,
  }));
  // 렌더 중에 받아야, 결과가 먼저 드러나거나 자동 이동이 굴리기 전에 나가지 않는다.
  if (state.seq !== seq) {
    setState(observe(state, seq, lastAction, mySeat));
  }
  const key = state.show?.key;
  const { rolling, reading } = state;

  // 굴리기 → 읽기 → 남은 시간 → 치우기.
  useEffect(() => {
    if (key === undefined) {
      return;
    }
    const timer = setTimeout(
      () => {
        setState((current) => {
          if (current.rolling) {
            return { ...current, rolling: false };
          }
          return current.reading && !current.moved
            ? { ...current, reading: false }
            : { ...current, show: null, reading: false };
        });
      },
      rolling ? ROLL_MS : reading ? READ_MS : HOLD_MS - READ_MS,
    );
    return () => clearTimeout(timer);
  }, [key, rolling, reading]);

  return { show: state.show, rolling, reading };
}
