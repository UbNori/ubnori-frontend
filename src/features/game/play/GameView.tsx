import { useEffect, useRef, useState } from 'react';
import { paths } from '@/app/paths';
import type { SchoolLook } from '@/features/university/api';
import { ButtonLink } from '@/shared/ui';
import { BoardView } from '../board/BoardView';
import type { EndReason, YutResult } from '../protocol';
import type { GameState } from '../reducer';
import { ActionPanel } from './ActionPanel';
import { useRemainingSeconds } from './countdown';
import { TurnPanel } from './TurnPanel';
import { groupPending, moveCandidates } from './yut';
import './play.css';

const END_REASONS: Record<EndReason, string> = {
  COMPLETED: '졸업 완주',
  IDLE_FORFEIT: '시간 초과 기권',
  ABSENT_FORFEIT: '연결 끊김 기권',
};

interface GameViewProps {
  game: GameState;
  /** 자리별 학교 모양(위치가 자리 번호). 없으면 null. */
  looks: (SchoolLook | null | undefined)[];
  /** 요청을 보내고 방송을 기다리는 중. 모든 조작이 잠긴다. */
  awaiting: boolean;
  onThrow(): void;
  onMove(result: YutResult, pieceId: number): void;
}

/**
 * 한 판의 화면: 차례·시간, 말판, 던지기·결과 고르기. 서버가 준 상태만 그리고 규칙은 판정하지 않는다
 * (단계는 `turn`을 읽고, 말이 갈 수 있는지는 서버가 거절한다). 스토어·연결을 모르고 props만 받는다.
 */
export function GameView({ game, looks, awaiting, onThrow, onMove }: GameViewProps) {
  // 고른 결과는 고른 때의 판 번호에 묶는다: 다음 행동이 오면(다른 번호) 앞 차례에 고른 것이 이어지지 않는다.
  const [chosen, setChosen] = useState<{ result: YutResult; seq: number } | null>(null);
  const sentSeq = useRef<number | null>(null);

  const mySeat = game.mySeat;
  const opponentSeat = mySeat === 0 || mySeat === 1 ? 1 - mySeat : null;
  const playing = game.phase === 'playing';
  const myTurn = mySeat !== null && game.currentSeat !== null ? game.currentSeat === mySeat : null;

  const kinds = groupPending(game.turn.pending);
  const moving = game.turn.throwsLeft === 0 && kinds.length > 0;
  // 고른 결과는 파생으로 판단한다: 방송으로 쌓인 결과에서 사라졌으면 선택은 풀린 것이고, 종류가 하나뿐이면 고를 필요가 없다.
  const selected: YutResult | null =
    kinds.length === 1
      ? kinds[0].result
      : chosen !== null &&
          chosen.seq === game.seq &&
          kinds.some(({ result }) => result === chosen.result)
        ? chosen.result
        : null;

  const canPick = playing && myTurn === true && moving && !awaiting && selected !== null;
  const candidates =
    canPick && mySeat !== null ? moveCandidates(game.sides[mySeat] ?? [], selected) : [];

  // 한 번에 보내기: 결과 종류가 하나뿐이고 움직일 말도 하나뿐이면 누르게 하지 않는다. 같은 판 번호에서는 한 번만 보낸다
  // (못 보냈으면 말이 눌리는 상태로 남아 있어 직접 누를 수 있다).
  const autoMove = canPick && kinds.length === 1 && candidates.length === 1 ? candidates[0] : null;
  useEffect(() => {
    if (autoMove === null || selected === null || sentSeq.current === game.seq) {
      return;
    }
    sentSeq.current = game.seq;
    onMove(selected, autoMove);
  }, [autoMove, selected, game.seq, onMove]);

  const turnSeconds = useRemainingSeconds(playing ? game.deadline : null, game.clockOffset);
  const graceSeconds = useRemainingSeconds(
    opponentSeat === null ? null : (game.graceDeadlines[opponentSeat] ?? null),
    game.clockOffset,
  );
  const opponentAbsent =
    playing && opponentSeat !== null && game.connected[opponentSeat] === false
      ? { secondsLeft: graceSeconds }
      : null;

  const pick =
    selected !== null && candidates.length > 0
      ? { pieceIds: new Set(candidates), onPick: (pieceId: number) => onMove(selected, pieceId) }
      : undefined;

  return (
    <div className="ub-game">
      {game.phase === 'over' ? (
        <section className="ub-game__over" aria-label="결과">
          <h2 className="ub-game__over-title">
            {mySeat === null
              ? '게임이 끝났어요'
              : game.winnerSeat === mySeat
                ? '이겼어요'
                : '졌어요'}
          </h2>
          {game.endReason && <p>{END_REASONS[game.endReason]}</p>}
          <ButtonLink to={paths.lobby} variant="secondary">
            로비로
          </ButtonLink>
        </section>
      ) : (
        <TurnPanel
          myTurn={myTurn}
          secondsLeft={turnSeconds}
          opponentAbsent={opponentAbsent}
          autoPlayed={playing && game.lastAction?.auto === true}
        />
      )}
      <BoardView sides={game.sides} mySeat={mySeat} looks={looks} pick={pick} />
      {game.phase !== 'over' && (
        <ActionPanel
          turn={game.turn}
          myTurn={playing && myTurn === true}
          awaiting={awaiting}
          selected={selected}
          onSelect={(result) => setChosen({ result, seq: game.seq })}
          onThrow={onThrow}
        />
      )}
    </div>
  );
}
