import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { useAuth } from '@/features/auth/authContext';
import { summarizeRecent, useMyRecent } from '@/features/game/record/myRecentApi';
import { usePlayerRanking, useSchoolRanking } from '@/features/ranking/rankingApi';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { Button, SkeletonText } from '@/shared/ui';
import './lobby.css';

/** 줄 하나의 상태: 값이 아직 없으면 불러오는 중, 실패했으면 그 줄만 다시 시도. 값이 있으면 다시 불러오는 중에도 값을 보인다. */
function Line({
  hasData,
  isError,
  retryLabel,
  onRetry,
  children,
}: {
  hasData: boolean;
  isError: boolean;
  retryLabel: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (hasData) {
    return <p className="ub-lobby__line">{children}</p>;
  }
  if (isError) {
    return (
      <p role="alert" className="ub-lobby__line">
        불러오지 못했어요{' '}
        <Button variant="secondary" aria-label={retryLabel} onClick={onRetry}>
          다시 시도
        </Button>
      </p>
    );
  }
  return (
    <p className="ub-lobby__line">
      <SkeletonText />
    </p>
  );
}

/** 로비의 내 카드: 닉네임·내 학교, 내 순위·MMR, 최근 10판 승패. 줄마다 따로 불러오고 따로 실패한다. */
export function LobbyMyCard() {
  const nickname = useAuth().auth?.nickname ?? '';
  const players = usePlayerRanking('all', 0, { fresh: true });
  const schools = useSchoolRanking('season', { fresh: true });
  const recent = useMyRecent();

  const school = schools.data?.me?.university ?? null;
  const me = players.data?.me ?? null;
  const summary = recent.data ? summarizeRecent(recent.data) : null;

  return (
    <section className="ub-lobby__panel ub-lobby__card" aria-label="내 카드">
      <p className="ub-lobby__me">
        {school && <SchoolBadge school={school} />}
        <span className="ub-lobby__me-text">
          <strong>{nickname}</strong>
          {school && (
            <>
              <br />
              {school.name}
            </>
          )}
        </span>
      </p>
      <Line
        hasData={players.data !== undefined}
        isError={players.isError}
        retryLabel="내 순위 다시 시도"
        onRetry={() => void players.refetch()}
      >
        {me && me.rank !== null ? `내 순위 ${me.rank}위 · MMR ${me.mmr}` : '아직 순위가 없어요'}
      </Line>
      <Line
        hasData={summary !== null}
        isError={recent.isError}
        retryLabel="최근 전적 다시 시도"
        onRetry={() => void recent.refetch()}
      >
        {summary && summary.games > 0
          ? `최근 ${summary.games}판 ${summary.wins}승 ${summary.losses}패`
          : '아직 둔 판이 없어요'}
      </Line>
      <Link to={paths.me} className="ub-lobby__mypage">
        마이페이지
      </Link>
    </section>
  );
}
