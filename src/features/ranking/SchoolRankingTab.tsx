import { SchoolBadge } from '@/features/university/SchoolBadge';
import { RankingError, RankingLoading } from './RankingState';
import { useSchoolRanking, type RankingPeriod, type SchoolEntry } from './rankingApi';
import { formatPeriodRange, formatWinRate, gamesToQualify, PERIOD_LABEL } from './rankingView';
import './ranking.css';

function noRank(entry: SchoolEntry, minGames: number | null): string {
  return minGames === null
    ? '순위 없음'
    : `순위 없음 · ${gamesToQualify(entry.games, minGames)}판 더`;
}

function summary(me: SchoolEntry | null, minGames: number | null, period: RankingPeriod): string {
  if (me === null) {
    return `내 학교는 아직 ${PERIOD_LABEL[period]} 기록이 없어요`;
  }
  if (me.rank === null) {
    return minGames === null
      ? '내 학교 · 순위 없음'
      : `내 학교 · 순위 없음 · 순위까지 ${gamesToQualify(me.games, minGames)}판 더`;
  }
  return `내 학교 · ${me.rank}위 · ${me.wins}승 ${me.losses}패 · ${formatWinRate(me.winRate)}`;
}

/** 학교 랭킹: 내 학교 요약, 기간, 안내, 승률 순 목록. */
export function SchoolRankingTab({ period }: { period: RankingPeriod }) {
  const query = useSchoolRanking(period);
  const ranking = query.data;

  if (!ranking) {
    return query.isError ? (
      <RankingError
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
      />
    ) : (
      <RankingLoading />
    );
  }

  const { minGames, me, entries } = ranking;
  // 기간을 바꾸는 동안에는 이전 기간의 데이터라, 새 기간 이름 옆에 이전 날짜가 붙지 않게 날짜를 숨긴다.
  const range =
    !query.isPlaceholderData && ranking.start && ranking.end
      ? formatPeriodRange(ranking.start, ranking.end)
      : '';

  return (
    <section className="ub-ranking__body" aria-labelledby="ub-ranking-schools-title">
      <h2 id="ub-ranking-schools-title" className="ub-ranking__title">
        학교 랭킹
      </h2>
      <p className="ub-ranking__period">
        {range ? `${PERIOD_LABEL[period]} · ${range}` : PERIOD_LABEL[period]}
      </p>
      <section className="ub-ranking__summary" aria-label="내 학교 위치">
        <p>{summary(me, minGames, period)}</p>
      </section>
      <p className="ub-ranking__hint">
        {minGames === null
          ? '승률 순이에요. 순위 자격을 채운 학교만 순위가 붙어요.'
          : `승률 순이에요. ${minGames}판 이상 반영된 학교만 순위가 붙어요.`}
      </p>
      {entries.length === 0 ? (
        <p className="ub-ranking__empty">아직 {PERIOD_LABEL[period]} 기록이 없어요</p>
      ) : (
        <ol className="ub-ranking__list" aria-busy={query.isPlaceholderData || undefined}>
          {entries.map((entry) => {
            const mine = me !== null && me.university.id === entry.university.id;
            return (
              <li
                key={entry.university.id}
                className="ub-ranking__row"
                aria-current={mine ? 'true' : undefined}
              >
                {entry.rank === null ? (
                  <span className="ub-ranking__rank" aria-hidden="true">
                    —
                  </span>
                ) : (
                  <span className="ub-ranking__rank">{`${entry.rank}위`}</span>
                )}
                <SchoolBadge school={entry.university} />
                <span className="ub-ranking__name">
                  <strong>{entry.university.shortName}</strong>
                  <span className="ub-ranking__sub">{entry.university.name}</span>
                  <span className="ub-ranking__sub">{`${entry.wins}승 ${entry.losses}패`}</span>
                  {entry.rank === null && (
                    <span className="ub-ranking__sub">{noRank(entry, minGames)}</span>
                  )}
                  {mine && <span className="ub-ranking__mine">내 학교</span>}
                </span>
                <strong className="ub-ranking__rate">{formatWinRate(entry.winRate)}</strong>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
