import { useEffect, useRef } from 'react';
import { useAuth } from '@/features/auth/authContext';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { ButtonLink } from '@/shared/ui';
import { RankingError, RankingLoading } from './RankingState';
import { usePlayerRanking, type PlayerMe, type PlayerScope } from './rankingApi';
import { rankingHref } from './rankingView';
import './ranking.css';

const NO_RANK = '아직 순위가 없어요. 빠른 대전을 한 판 끝내면 올라요';

function summary(me: PlayerMe | null, scope: PlayerScope): string {
  if (me === null) {
    return scope === 'school' ? '학교 정보가 없어요' : NO_RANK;
  }
  if (me.rank === null) {
    return NO_RANK;
  }
  return `내 순위 ${me.rank}위 · MMR ${me.mmr} · 반영 ${me.games}판`;
}

/** 개인(전체)·교내 랭킹: 내 순위 요약, 현재 MMR 순 목록, 쪽 넘김. `page`는 주소의 쪽(1부터). */
export function PlayerRankingTab({ scope, page }: { scope: PlayerScope; page: number }) {
  const nickname = useAuth().auth?.nickname ?? null;
  const query = usePlayerRanking(scope, page - 1);
  const heading = useRef<HTMLHeadingElement>(null);
  const hasData = query.data !== undefined;
  const shownPage = useRef(page);
  const tab = scope === 'all' ? 'players' : 'mates';

  // 쪽을 넘긴 뒤에는 목록 제목으로 초점을 옮겨 바뀐 것을 알린다. 처음 그릴 때는 옮기지 않는다.
  useEffect(() => {
    // 제목이 아직 없으면(불러오는 중·오류) 옮기지 않고 기억도 갱신하지 않아, 제목이 생긴 뒤에 옮긴다.
    if (shownPage.current !== page && heading.current) {
      shownPage.current = page;
      heading.current.focus();
    }
  }, [page, hasData]);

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

  const title = scope === 'all' ? '개인 랭킹' : '교내 랭킹';
  const { items, totalPages, totalElements, me } = ranking;
  // 쪽을 넘기는 동안은 이전 쪽의 데이터가 보이므로, 쪽 번호·이동 링크도 보이는 데이터의 쪽을 따른다.
  const visiblePage = query.isPlaceholderData ? ranking.page + 1 : page;
  const nobody = items.length === 0 && totalElements === 0;
  const outOfRange = items.length === 0 && !nobody;

  return (
    <section className="ub-ranking__body" aria-labelledby="ub-ranking-players-title">
      <h2 ref={heading} tabIndex={-1} id="ub-ranking-players-title" className="ub-ranking__title">
        {title}
      </h2>
      <p className="ub-ranking__hint">현재 MMR 순이에요</p>
      <section className="ub-ranking__summary" aria-label="내 순위">
        <p>{summary(me, scope)}</p>
      </section>
      {nobody && <p className="ub-ranking__empty">아직 순위에 오른 사람이 없어요</p>}
      {outOfRange && (
        <>
          <p className="ub-ranking__empty">이 쪽에는 아무도 없어요</p>
          <ButtonLink variant="secondary" to={rankingHref({ tab })}>
            첫 쪽으로
          </ButtonLink>
        </>
      )}
      {items.length > 0 && (
        <ol className="ub-ranking__list" aria-busy={query.isPlaceholderData || undefined}>
          {items.map((item) => {
            const mine = nickname !== null && item.nickname === nickname;
            return (
              <li
                key={`${item.rank}-${item.nickname}`}
                className="ub-ranking__row"
                aria-current={mine ? 'true' : undefined}
              >
                <span className="ub-ranking__rank">{`${item.rank}위`}</span>
                {item.university && <SchoolBadge school={item.university} />}
                <span className="ub-ranking__name">
                  <strong>{item.nickname}</strong>
                  {item.university && (
                    <span className="ub-ranking__sub">{item.university.shortName}</span>
                  )}
                  <span className="ub-ranking__sub">{`${item.games}판`}</span>
                  {mine && <span className="ub-ranking__mine">나</span>}
                </span>
                <strong className="ub-ranking__rate">{`MMR ${item.mmr}`}</strong>
              </li>
            );
          })}
        </ol>
      )}
      {totalPages > 1 && !outOfRange && (
        <nav className="ub-ranking__pager" aria-label="쪽 이동">
          {visiblePage > 1 ? (
            <ButtonLink variant="secondary" to={rankingHref({ tab, page: visiblePage - 1 })}>
              이전
            </ButtonLink>
          ) : (
            <span />
          )}
          <span>{`${visiblePage} / ${totalPages} 쪽`}</span>
          {visiblePage < totalPages ? (
            <ButtonLink variant="secondary" to={rankingHref({ tab, page: visiblePage + 1 })}>
              다음
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      )}
    </section>
  );
}
