import { useEffect, useId, useRef } from 'react';
import { END_REASONS } from '@/features/game/play/endReasons';
import { useMyGames, type MyGame } from '@/features/game/record/myGamesApi';
import { ReportButton } from '@/features/moderation/ReportButton';
import { errorMessage } from '@/shared/api';
import { Button, ButtonLink, SkeletonBar, SkeletonStatus } from '@/shared/ui';
import { formatEndedDate, formatMmrDelta, myPageHref } from './myPageView';
import './mypage.css';

const MODES = { QUICK: '빠른 대전', FRIENDLY: '친선전' } as const;

function Row({ game }: { game: MyGame }) {
  const delta = formatMmrDelta(game.mmrDelta);
  const date = formatEndedDate(game.endedAt);
  // 끝까지 둔 판은 이유를 적지 않는다. 기권만 알린다.
  const forfeit =
    game.endReason && game.endReason !== 'COMPLETED' ? END_REASONS[game.endReason] : null;
  const detail = [game.mode && MODES[game.mode], forfeit].filter(Boolean).join(' · ');
  const opponent = game.opponentNickname ?? '알 수 없는 상대';

  return (
    <li className="ub-me__row">
      <strong className={`ub-me__result ub-me__result--${game.result === 'WIN' ? 'win' : 'lose'}`}>
        {game.result === 'WIN' ? '승' : '패'}
      </strong>
      <span className="ub-me__opponent">
        <strong>{opponent}</strong>
        {game.opponentSchool && <span className="ub-me__sub">{game.opponentSchool}</span>}
        {detail && <span className="ub-me__sub">{detail}</span>}
      </span>
      <span className="ub-me__meta">
        {delta && <strong>{delta}</strong>}
        {date && <span className="ub-me__sub">{date}</span>}
        <ReportButton
          gameId={game.gameId}
          opponent={opponent}
          aria-label={['신고:', opponent, date].filter(Boolean).join(' ')}
          className="ub-me__report"
        >
          신고
        </ReportButton>
      </span>
    </li>
  );
}

/** 지난 판 목록. 최근에 끝난 판부터 10판씩이고, 쪽은 주소가 정한다(`page`는 1부터). */
export function MyGameList({ page }: { page: number }) {
  const query = useMyGames(page);
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const shownPage = useRef(page);

  // 쪽을 넘긴 뒤에는 목록 제목으로 초점을 옮겨 바뀐 것을 알린다. 처음 그릴 때는 옮기지 않는다.
  useEffect(() => {
    if (shownPage.current !== page) {
      shownPage.current = page;
      heading.current?.focus();
    }
  }, [page]);

  const data = query.data;
  let body;
  if (!data) {
    body = query.isError ? (
      <div role="alert" className="ub-me__state">
        <p>{errorMessage(query.error)}</p>
        <Button variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    ) : (
      <SkeletonStatus className="ub-me__list">
        {[0, 1, 2].map((row) => (
          <div key={row} className="ub-me__row">
            <SkeletonBar width="1.5rem" size="lg" />
            <span className="ub-me__opponent">
              <SkeletonBar size="text" width="50%" />
              <SkeletonBar size="text" width="70%" />
            </span>
            <span className="ub-me__meta">
              <SkeletonBar size="text" width="2.5rem" />
              <span className="ub-me__sub">
                <SkeletonBar size="text" width="5rem" />
              </span>
              {/* 신고 버튼 자리 */}
              <span className="ub-me__report-slot" />
            </span>
          </div>
        ))}
      </SkeletonStatus>
    );
  } else if (data.totalElements === 0) {
    body = <p className="ub-me__line">아직 둔 판이 없어요</p>;
  } else if (data.items.length === 0) {
    body = (
      <>
        <p className="ub-me__line">이 쪽에는 기록이 없어요</p>
        <ButtonLink variant="secondary" to={myPageHref(1)}>
          첫 쪽으로
        </ButtonLink>
      </>
    );
  } else {
    // 쪽을 넘기는 동안은 이전 쪽이 보이므로, 쪽 번호와 이동 링크도 보이는 쪽을 따른다.
    const visiblePage = query.isPlaceholderData ? data.page + 1 : page;
    body = (
      <>
        <ol className="ub-me__list" aria-busy={query.isPlaceholderData || undefined}>
          {data.items.map((game) => (
            <Row key={game.gameId} game={game} />
          ))}
        </ol>
        {data.totalPages > 1 && (
          <nav className="ub-me__pager" aria-label="쪽 이동">
            {visiblePage > 1 ? (
              <ButtonLink variant="secondary" to={myPageHref(visiblePage - 1)}>
                이전
              </ButtonLink>
            ) : (
              <span />
            )}
            <span>{`${visiblePage} / ${data.totalPages} 쪽`}</span>
            {visiblePage < data.totalPages ? (
              <ButtonLink variant="secondary" to={myPageHref(visiblePage + 1)}>
                다음
              </ButtonLink>
            ) : (
              <span />
            )}
          </nav>
        )}
      </>
    );
  }

  return (
    <section className="ub-me__panel" aria-labelledby={titleId}>
      <h2 ref={heading} tabIndex={-1} id={titleId} className="ub-me__title">
        지난 판
      </h2>
      {body}
    </section>
  );
}
