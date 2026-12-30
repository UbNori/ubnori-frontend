import { errorMessage } from '@/shared/api';
import { Button, SkeletonBar, SkeletonCircle, SkeletonStatus } from '@/shared/ui';

const ROWS = [0, 1, 2, 3, 4];

/** 랭킹을 처음 불러오는 동안: 제목·요약·줄 다섯 개의 자리. */
export function RankingLoading() {
  return (
    <SkeletonStatus className="ub-ranking__body">
      <SkeletonBar size="lg" width="8rem" />
      <div className="ub-ranking__summary">
        <SkeletonBar width="70%" />
      </div>
      <div className="ub-ranking__list">
        {ROWS.map((row) => (
          <div key={row} className="ub-ranking__row">
            <span className="ub-ranking__rank">
              <SkeletonBar />
            </span>
            <SkeletonCircle size="4rem" />
            <span className="ub-ranking__name ub-ranking__name--skeleton">
              <SkeletonBar width="min(7rem, 100%)" />
              <SkeletonBar width="min(5rem, 75%)" />
            </span>
            <span className="ub-ranking__rate">
              <SkeletonBar />
            </span>
          </div>
        ))}
      </div>
    </SkeletonStatus>
  );
}

/** 랭킹을 못 불렀을 때: 이유와 다시 시도. `retrying`이면 버튼이 처리 중이다. */
export function RankingError({
  error,
  retrying,
  onRetry,
}: {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="ub-ranking__state ub-ranking__error">
      <p>{errorMessage(error)}</p>
      <Button variant="secondary" loading={retrying} onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}
