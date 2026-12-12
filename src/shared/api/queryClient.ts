import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './ApiError';

const MAX_RETRIES = 2;

/**
 * 조회 실패를 다시 시도할지. 잘못된 요청·권한 없음 같은 4xx는 다시 해도 같은 결과라 바로 실패로 보여 주고,
 * 네트워크 오류와 5xx만 두 번까지 다시 시도한다. (401은 api 클라이언트가 재발급·재시도를 이미 했다.)
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false;
  }
  return failureCount < MAX_RETRIES;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        // 탭에 돌아올 때마다 다시 불러오면 게임 중 화면이 깜빡이고 서버 부담이 는다. 필요한 곳에서 켠다.
        refetchOnWindowFocus: false,
        staleTime: 30_000,
      },
      // 가입·제출처럼 한 번만 실행돼야 하는 요청은 자동으로 다시 보내지 않는다.
      mutations: { retry: false },
    },
  });
}

/**
 * 쪽·기간이 바뀌는 동안 이전 목록을 남긴다(`placeholderData`). 단, **마지막 자리만 다를 때**다: 앞자리(종류·회원 번호·범위)가
 * 하나라도 다르면 남기지 않는다. 계정을 바꿨거나 개인↔교내를 옮겼는데 이전 목록·"내 순위"가 보이면 틀린 정보다.
 * `keepPreviousData`는 캐시를 비워도 화면이 쥔 값을 남기므로 회원별 목록에는 쓰지 않는다.
 */
export function keepWhenOnlyLastPartChanged(key: readonly unknown[]) {
  const stem = JSON.stringify(key.slice(0, -1));
  return <T>(
    previous: T | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ) =>
    previousQuery && JSON.stringify(previousQuery.queryKey.slice(0, -1)) === stem
      ? previous
      : undefined;
}
