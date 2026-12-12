import type { QueryClient } from '@tanstack/react-query';
import type { Session } from '@/shared/api';

/**
 * 로그인한 회원이 바뀌면(로그아웃·만료 포함) 요청 캐시를 모두 비운다. 그러지 않으면 같은 탭에서 다른 계정으로 들어갔을 때
 * 앞 사람의 응답(학적 현황처럼 키에 회원 번호가 없는 것)이 새로 받기 전까지 보인다. 같은 회원의 토큰 갱신은 건드리지 않는다.
 * @returns 지켜보기를 그만두는 함수
 */
export function clearCacheOnUserChange(
  session: Pick<Session, 'getAuth' | 'subscribe'>,
  client: Pick<QueryClient, 'clear'>,
): () => void {
  let userId = session.getAuth()?.userId ?? null;
  return session.subscribe(() => {
    const next = session.getAuth()?.userId ?? null;
    const changed = userId !== null && next !== userId;
    userId = next;
    if (changed) {
      client.clear();
    }
  });
}
