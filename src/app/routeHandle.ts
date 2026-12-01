import { useMatches } from 'react-router';

/** 라우트마다 정하는 화면 틀 설정. */
export interface RouteHandle {
  /** 이 화면은 자기 과잠 머리를 직접 그린다. 공통 머리를 그리지 않는다. */
  ownHeader?: boolean;
}

/** 지금 화면이 자기 머리를 직접 그리는 화면인지. */
export function useOwnHeader(): boolean {
  return useMatches().some((match) => (match.handle as RouteHandle | undefined)?.ownHeader);
}
