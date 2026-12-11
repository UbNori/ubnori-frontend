import { errorMessage } from '@/shared/api';
import { Button, Spinner } from '@/shared/ui';

/** 랭킹을 처음 불러오는 동안. */
export function RankingLoading() {
  return (
    <div className="ub-ranking__state">
      <Spinner />
    </div>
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
