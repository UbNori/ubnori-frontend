import { paths } from '@/app/paths';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { ButtonLink } from '@/shared/ui';
import type { EndReason } from '../protocol';
import { myDelta, type GameRecord, type RecordState } from '../record/recordApi';
import type { GameState } from '../reducer';
import './play.css';

const END_REASONS: Record<EndReason, string> = {
  COMPLETED: '졸업 완주',
  IDLE_FORFEIT: '시간 초과 기권',
  ABSENT_FORFEIT: '연결 끊김 기권',
};

const PIECES_PER_SIDE = 4;

interface ResultPanelProps {
  game: Pick<GameState, 'mySeat' | 'winnerSeat' | 'endReason'>;
  record: RecordState;
}

function mmrText({ status, record }: RecordState): string {
  if (status === 'idle') {
    return '';
  }
  if (status === 'loading') {
    return '점수를 계산하는 중이에요';
  }
  const delta = record ? myDelta(record) : undefined;
  if (status === 'unavailable' || delta === undefined) {
    return '점수 변동을 불러오지 못했어요';
  }
  if (delta === null) {
    return '점수에 반영되지 않은 판이에요';
  }
  return `MMR ${delta > 0 ? '+' : delta < 0 ? '-' : '±'}${Math.abs(delta)}`;
}

/** 내 줄이 위로 오게 자리를 정렬한다. */
function inOrder(record: GameRecord) {
  return [...record.players].sort(
    (a, b) => Number(b.seat === record.mySeat) - Number(a.seat === record.mySeat),
  );
}

/**
 * 끝난 판의 결과 카드. 승패·이유는 방송으로 받은 판 상태에서, 점수·양쪽 요약·판 종류는 서버 기록에서 온다
 * (기록은 저장되는 대로 늦게 올 수 있어 승패는 기록을 기다리지 않는다).
 */
export function ResultPanel({ game, record }: ResultPanelProps) {
  const known = game.mySeat !== null;
  const won = known && game.winnerSeat === game.mySeat;
  const variant = !known ? '' : won ? ' ub-result--win' : ' ub-result--lose';
  const title = !known ? '게임이 끝났어요' : won ? '이겼어요' : '졌어요';
  const ready = record.status === 'ready' ? record.record : null;

  return (
    <section className={`ub-result${variant}`} aria-label="결과">
      {won && <p className="ub-result__eyebrow">졸업장</p>}
      <h2 className="ub-result__title">{title}</h2>
      {known && !won && <p className="ub-result__cheer">다음 판엔 이길 수 있어요</p>}
      {game.endReason && <p className="ub-result__reason">{END_REASONS[game.endReason]}</p>}
      <output className="ub-result__mmr">{mmrText(record)}</output>
      {ready && (
        <ul className="ub-result__players" aria-label="양쪽 결과">
          {inOrder(ready).map((player) => (
            <li key={player.seat} className="ub-result__player">
              {player.university && <SchoolBadge school={player.university} labelled />}
              <span className="ub-result__name">{player.nickname}</span>
              {player.seat === ready.mySeat && <span className="ub-result__me">나</span>}
              <span className="ub-result__pieces">
                졸업 {player.finishedPieces}/{PIECES_PER_SIDE}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="ub-result__actions">
        <ButtonLink to={paths.lobby} variant="secondary">
          로비로
        </ButtonLink>
        {ready?.mode === 'QUICK' && (
          <ButtonLink to={paths.lobby} state={{ rematch: true }} variant="primary">
            다시 하기
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
