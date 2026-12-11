import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { PlayerRankingTab } from '@/features/ranking/PlayerRankingTab';
import { SchoolRankingTab } from '@/features/ranking/SchoolRankingTab';
import type { RankingPeriod } from '@/features/ranking/rankingApi';
import {
  parseRankingParams,
  PERIOD_LABEL,
  rankingHref,
  type RankingTab,
} from '@/features/ranking/rankingView';
import '@/features/ranking/ranking.css';
import { JacketHeader } from '@/shared/ui';

const TAB_LABEL: Record<RankingTab, string> = {
  schools: '학교',
  players: '개인',
  mates: '교내',
};
const PERIODS: readonly RankingPeriod[] = ['season', 'week'];

/** 랭킹: 학교 / 개인 / 교내 탭. 탭·기간·쪽은 주소가 정한다(새로고침·공유·뒤로 가기가 그대로 된다). */
export function RankingPage() {
  const [search] = useSearchParams();
  const { tab, period, page } = parseRankingParams(search);

  let body;
  if (tab === 'schools') {
    body = <SchoolRankingTab period={period} />;
  } else {
    body = <PlayerRankingTab scope={tab === 'players' ? 'all' : 'school'} page={page} />;
  }

  return (
    <>
      <JacketHeader title="랭킹" back={{ to: paths.lobby, label: '로비로' }} />
      <main className="ub-page ub-page--narrow ub-ranking">
        <title>랭킹 · 윱놀이</title>
        <nav aria-label="랭킹 종류" className="ub-ranking__tabs">
          {(Object.keys(TAB_LABEL) as RankingTab[]).map((key) => (
            <Link
              key={key}
              to={rankingHref({ tab: key })}
              className="ub-ranking__tab"
              aria-current={key === tab ? 'page' : undefined}
            >
              {TAB_LABEL[key]}
            </Link>
          ))}
        </nav>
        {tab === 'schools' && (
          <nav aria-label="기간" className="ub-ranking__periods">
            {PERIODS.map((key) => (
              <Link
                key={key}
                to={rankingHref({ tab: 'schools', period: key })}
                className="ub-ranking__tab"
                aria-current={key === period ? 'page' : undefined}
              >
                {PERIOD_LABEL[key]}
              </Link>
            ))}
          </nav>
        )}
        {body}
      </main>
    </>
  );
}
