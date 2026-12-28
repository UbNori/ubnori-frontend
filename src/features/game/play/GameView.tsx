import { useEffect, useRef, useState } from 'react';
import type { SchoolLook } from '@/features/university/api';
import { BoardView } from '../board/BoardView';
import { pickTargets, useMoveReplay } from '../board/useMoveReplay';
import type { EmoteCode, YutResult } from '../protocol';
import type { RecordState } from '../record/recordApi';
import type { SchoolStanding } from '../record/schoolStanding';
import type { GameState } from '../reducer';
import { ActionPanel } from './ActionPanel';
import { useRemainingSeconds } from './countdown';
import { CapToss } from './CapToss';
import { EmoteBubble } from './EmoteBubble';
import { EmotePanel } from './EmotePanel';
import { GradeBannerCard } from './GradeBannerCard';
import { ResultPanel } from './ResultPanel';
import { ThrowStage } from './ThrowStage';
import { TurnPanel } from './TurnPanel';
import { useCaptureStamp } from './useCaptureStamp';
import { useCapToss } from './useCapToss';
import { useGradeBanner } from './useGradeBanner';
import { useThrowShow } from './useThrowShow';
import { groupPending, maskThrow, moveCandidates } from './yut';
import './play.css';

interface GameViewProps {
  game: GameState;
  /** 자리별 학교 모양(위치가 자리 번호). 없으면 null. */
  looks: (SchoolLook | null | undefined)[];
  /** 끝난 판의 서버 기록(점수 변동·양쪽 요약·판 종류). 판이 끝나기 전엔 `idle`. */
  record: RecordState;
  /** 이 판이 반영된 뒤의 내 학교 시즌 위치(결과 카드의 학교 점수). 반영되지 않은 판이면 `idle`. */
  schoolStanding: SchoolStanding;
  /** 요청을 보내고 방송을 기다리는 중. 모든 조작이 잠긴다. */
  awaiting: boolean;
  onThrow(): void;
  onMove(result: YutResult, pieceId: number): void;
  /** 이모티콘을 보낸다. 연결이 없어 못 보냈으면 false(칩은 접히지 않는다). */
  onEmote(code: EmoteCode): boolean;
}

/**
 * 한 판의 화면: 차례·시간, 말판, 던지기·결과 고르기. 서버가 준 상태만 그리고 규칙은 판정하지 않는다
 * (단계는 `turn`을 읽고, 말이 갈 수 있는지는 서버가 거절한다). 스토어·연결을 모르고 props만 받는다.
 */
export function GameView({
  game,
  looks,
  record,
  schoolStanding,
  awaiting,
  onThrow,
  onMove,
  onEmote,
}: GameViewProps) {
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

  // 윷가락이 구르는 동안에는 결과를 드러내지 않고 조작과 자동 이동을 멈춘다.
  const { show: thrownShow, rolling, reading } = useThrowShow(game.seq, game.lastAction, mySeat);

  const canPick =
    playing && myTurn === true && moving && !awaiting && !rolling && selected !== null;
  const candidates =
    canPick && mySeat !== null ? moveCandidates(game.sides[mySeat] ?? [], selected) : [];

  // 한 번에 보내기: 결과 종류가 하나뿐이고 움직일 말도 하나뿐이면 누르게 하지 않는다. 같은 판 번호에서는 한 번만 보낸다
  // (못 보냈으면 말이 눌리는 상태로 남아 있어 직접 누를 수 있다).
  const autoMove =
    canPick && !reading && kinds.length === 1 && candidates.length === 1 ? candidates[0] : null;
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

  // 판은 이동 연출만큼 뒤에 따라온다. 누를 것은 화면에 보이는 말로 정하고, 보낼 번호는 서버 후보를 따른다.
  const replay = useMoveReplay(game.sides, game.seq, game.lastAction);
  const banner = useGradeBanner(game.seq, game.lastAction, replay.moving?.seq ?? null);
  const stamp = useCaptureStamp(game.seq, game.lastAction, replay.moving?.seq ?? null);
  const toss = useCapToss(game.seq, game.lastAction, replay.moving?.seq ?? null);
  const targets =
    mySeat === null
      ? new Map<number, number>()
      : pickTargets(replay.sides[mySeat] ?? [], game.sides[mySeat] ?? [], candidates);
  const pick =
    selected !== null && targets.size > 0
      ? {
          pieceIds: new Set(targets.keys()),
          onPick: (pieceId: number) => onMove(selected, targets.get(pieceId) ?? pieceId),
        }
      : undefined;

  return (
    <div className="ub-game">
      {toss && toss.seat === mySeat && (
        <CapToss key={toss.key} color={looks[toss.seat]?.primaryColor} />
      )}
      {game.phase === 'over' ? (
        <ResultPanel game={game} record={record} schoolStanding={schoolStanding} />
      ) : (
        <TurnPanel
          myTurn={myTurn}
          secondsLeft={turnSeconds}
          opponentAbsent={opponentAbsent}
          autoPlayed={playing && game.lastAction?.auto === true}
        />
      )}
      {game.phase !== 'over' && opponentSeat !== null && (
        <EmoteBubble entry={game.emotes[opponentSeat] ?? null} mine={false} />
      )}
      <div className="ub-game__stage">
        <BoardView
          sides={replay.sides}
          moving={replay.moving}
          mySeat={mySeat}
          looks={looks}
          pick={pick}
          stamp={game.phase === 'over' ? undefined : stamp}
        />
        {game.phase !== 'over' && (
          <ThrowStage show={thrownShow} rolling={rolling} mySeat={mySeat}>
            <GradeBannerCard
              banner={banner}
              mySeat={mySeat}
              look={banner ? looks[banner.seat] : null}
            />
          </ThrowStage>
        )}
      </div>
      {game.phase !== 'over' && mySeat !== null && (
        <EmoteBubble entry={game.emotes[mySeat] ?? null} mine />
      )}
      {game.phase !== 'over' && (
        <ActionPanel
          turn={
            rolling && thrownShow?.key === game.seq && thrownShow.seat === game.currentSeat
              ? maskThrow(game.turn, thrownShow.result)
              : game.turn
          }
          myTurn={playing && myTurn === true}
          awaiting={awaiting || (rolling && myTurn === true)}
          selected={selected}
          onSelect={(result) => setChosen({ result, seq: game.seq })}
          onThrow={onThrow}
        />
      )}
      {game.phase !== 'over' && <EmotePanel onSend={onEmote} />}
    </div>
  );
}
