import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { ReportButton } from '@/features/moderation/ReportButton';
import { formatWinRate, gamesToQualify } from '@/features/ranking/rankingView';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { ButtonLink } from '@/shared/ui';

import { myDelta, mySchoolCounted, type GameRecord, type RecordState } from '../record/recordApi';
import type { SchoolStanding } from '../record/schoolStanding';
import type { GameState } from '../reducer';
import { END_REASONS } from './endReasons';
import './play.css';

const PIECES_PER_SIDE = 4;

interface ResultPanelProps {
  game: Pick<GameState, 'gameId' | 'mySeat' | 'winnerSeat' | 'endReason'>;
  record: RecordState;
  /** 이 판이 반영된 뒤의 내 학교 시즌 위치. 반영되지 않은 판이면 `idle`. */
  schoolStanding: SchoolStanding;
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

/** 학교 점수 블록의 반영 줄. 점수에 안 넣은 판·기록이 없을 때·내 자리를 모를 때는 null(블록을 그리지 않는다). */
function countedText(record: GameRecord | null, won: boolean): string | null {
  if (record === null || typeof myDelta(record) !== 'number') {
    return null;
  }
  if (mySchoolCounted(record) !== true) {
    return '반영 한도를 넘어 학교 기록에는 안 들어갔어요';
  }
  return won ? '이긴 판이 우리 학교 기록에 쌓였어요' : '이 판이 우리 학교 기록에 들어갔어요';
}

/** 내 학교의 이번 시즌 위치 줄. 보여 줄 것이 없으면 null. */
function standingText({ status, standing, minGames }: SchoolStanding): string | null {
  if (status === 'loading') {
    return '학교 순위를 불러오는 중이에요';
  }
  if (status !== 'ready' || standing === null) {
    return null;
  }
  const name = standing.university.shortName;
  if (standing.rank !== null) {
    return `${name} · 이번 시즌 ${standing.rank}위 · 승률 ${formatWinRate(standing.winRate)}`;
  }
  return minGames === null
    ? `${name} · 이번 시즌 순위 없음`
    : `${name} · 이번 시즌 순위 없음 · 순위까지 ${gamesToQualify(standing.games, minGames)}판 더`;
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
export function ResultPanel({ game, record, schoolStanding }: ResultPanelProps) {
  const known = game.mySeat !== null;
  const won = known && game.winnerSeat === game.mySeat;
  const variant = !known ? '' : won ? ' ub-result--win' : ' ub-result--lose';
  const title = !known ? '게임이 끝났어요' : won ? '이겼어요' : '졌어요';
  const ready = record.status === 'ready' ? record.record : null;
  // 서버는 저장된 판만 신고를 받으므로 기록을 받은 뒤에만 보인다.
  const opponent = known
    ? ready?.players.find((player) => player.seat !== ready.mySeat)
    : undefined;
  const counted = countedText(ready, won);
  const position =
    ready !== null && mySchoolCounted(ready) === true ? standingText(schoolStanding) : null;

  return (
    <section className={`ub-result${variant}`} aria-label="결과">
      {won && <p className="ub-result__eyebrow">졸업장</p>}
      <h2 className="ub-result__title">{title}</h2>
      {known && !won && <p className="ub-result__cheer">다음 판엔 이길 수 있어요</p>}
      {game.endReason && <p className="ub-result__reason">{END_REASONS[game.endReason]}</p>}
      <output className="ub-result__mmr">{mmrText(record)}</output>
      {counted !== null && (
        <section className="ub-result__school" aria-label="학교 점수">
          <p>{counted}</p>
          {position !== null && <p>{position}</p>}
          {position !== null && schoolStanding.status === 'ready' && (
            <Link className="ub-result__school-link" to={paths.ranking}>
              랭킹 보기
            </Link>
          )}
        </section>
      )}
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
      {opponent && (
        // 판이 바뀌면 새로 만들어, 앞 판에서 연 신고 창이 남지 않게 한다.
        <ReportButton
          key={game.gameId}
          gameId={game.gameId}
          opponent={opponent.nickname || '알 수 없는 상대'}
          className="ub-result__report"
        >
          상대 신고
        </ReportButton>
      )}
    </section>
  );
}
