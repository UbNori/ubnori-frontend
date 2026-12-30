import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useSchoolRanking } from '@/features/ranking/rankingApi';
import { formatWinRate, mySchoolSummary } from '@/features/ranking/rankingView';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { Button, SkeletonBar, SkeletonCircle, SkeletonText } from '@/shared/ui';
import './lobby.css';

const TOP = 3;

/** 로비의 "이번 시즌 학교 순위": 순위 있는 앞 3곳, 내 학교 한 줄 요약, 전체 보기. */
export function LobbySchoolTop() {
  const query = useSchoolRanking('season', { fresh: true });
  const ranking = query.data;
  const top = ranking?.entries.filter((entry) => entry.rank !== null).slice(0, TOP) ?? [];
  const me = ranking?.me ?? null;

  let body;
  if (!ranking) {
    body = query.isError ? (
      <p role="alert" className="ub-lobby__line">
        불러오지 못했어요{' '}
        <Button
          variant="secondary"
          aria-label="학교 순위 다시 시도"
          onClick={() => void query.refetch()}
        >
          다시 시도
        </Button>
      </p>
    ) : (
      <>
        <div className="ub-lobby__top">
          {Array.from({ length: TOP }, (_, row) => (
            <div key={row} className="ub-lobby__top-row">
              <span className="ub-lobby__top-rank">
                <SkeletonBar />
              </span>
              <SkeletonCircle size="var(--list-badge)" />
              <span className="ub-lobby__top-name">
                <SkeletonBar width="min(6rem, 100%)" />
              </span>
              <span className="ub-lobby__top-rate">
                <SkeletonBar width="3rem" />
              </span>
            </div>
          ))}
        </div>
        <p className="ub-lobby__line">
          <SkeletonText width="70%" />
        </p>
      </>
    );
  } else {
    body = (
      <>
        {top.length === 0 ? (
          <p className="ub-lobby__line">아직 순위에 오른 학교가 없어요</p>
        ) : (
          <ol className="ub-lobby__top">
            {top.map((entry) => {
              const mine = me !== null && me.university.id === entry.university.id;
              return (
                <li
                  key={entry.university.id}
                  className="ub-lobby__top-row"
                  aria-current={mine ? 'true' : undefined}
                >
                  <span className="ub-lobby__top-rank">{`${entry.rank}위`}</span>
                  <SchoolBadge school={entry.university} />
                  <span className="ub-lobby__top-name">
                    <strong>{entry.university.shortName}</strong>
                    {mine && <span className="ub-lobby__muted"> · 내 학교</span>}
                  </span>
                  <span className="ub-lobby__top-rate">{formatWinRate(entry.winRate)}</span>
                </li>
              );
            })}
          </ol>
        )}
        <p className="ub-lobby__line">{mySchoolSummary(me, ranking.minGames, 'season')}</p>
        <Link className="ub-lobby__more" to={paths.ranking}>
          전체 보기
        </Link>
      </>
    );
  }

  return (
    <section className="ub-lobby__panel ub-lobby__card" aria-labelledby="ub-lobby-top-title">
      <h2 id="ub-lobby-top-title" className="ub-lobby__subtitle">
        이번 시즌 학교 순위
      </h2>
      {body}
    </section>
  );
}
