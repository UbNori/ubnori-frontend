import { paths } from '@/app/paths';
import { ApiError, type AccountStatus, type AuthResponse } from '@/shared/api';
import type { Role } from './role';

/** 화면(라우트)이 요구하는 접근 수준. 백엔드의 접근 규칙과 같은 구분이다. */
export type Access =
  /** 로그인하지 않은 사람만(가입·로그인). */
  | 'guest'
  /** 로그인한 사람 누구나, 인증 전이어도(학적 인증 화면). 이미 인증을 마쳤으면 필요 없다. */
  | 'signedIn'
  /** 학적 인증을 마친(ACTIVE) 회원. */
  | 'active'
  /** ACTIVE 상태의 관리자. */
  | 'admin';

export type AccessDecision = { allow: true } | { allow: false; redirectTo: string };

/** 로그인 직후, 그리고 이미 로그인한 사람이 가입·로그인 화면에 왔을 때 보낼 화면. */
export function homePathFor(status: AccountStatus): string {
  switch (status) {
    case 'ACTIVE':
      return paths.lobby;
    case 'PENDING_VERIFICATION':
    case 'UNDER_REVIEW':
    case 'REJECTED':
      return paths.onboarding;
    case 'SUSPENDED':
    // 탈퇴한 계정도 로그인 상태를 가질 수 없다.
    case 'WITHDRAWN':
      return paths.home;
  }
}

/** 이 앱 안의 경로인지(프로토콜이 붙은 주소나 `//`로 시작하는 바깥 주소가 아닌지). */
function isInternalPath(path: unknown): path is string {
  return typeof path === 'string' && path.startsWith('/') && !path.startsWith('//');
}

/**
 * 로그인 뒤 갈 화면. 로그인하라고 쫓겨난 사람은 원래 가려던 화면(from)으로 돌려보내되,
 * 그 화면은 인증을 마친 회원만 갈 수 있으므로 ACTIVE일 때만 따른다.
 */
export function postLoginPath(status: AccountStatus, from?: unknown): string {
  return status === 'ACTIVE' && isInternalPath(from) ? from : homePathFor(status);
}

/**
 * 계정 상태에 따라 화면에 들어가게 할지, 어디로 보낼지 정한다. 서버가 최종 판단하므로 이 규칙은 화면 안내용이다.
 * 정지된 계정은 로그인 상태를 가질 수 없어(재발급이 막힌다) 비회원과 같게 다룬다.
 */
export function decideAccess(
  access: Access,
  auth: AuthResponse | null,
  role: Role | null,
  from?: unknown,
): AccessDecision {
  const member = auth && auth.accountStatus !== 'SUSPENDED' ? auth : null;

  if (!member) {
    return access === 'guest' ? { allow: true } : { allow: false, redirectTo: paths.login };
  }

  const status = member.accountStatus;
  switch (access) {
    case 'guest':
      return { allow: false, redirectTo: postLoginPath(status, from) };
    case 'signedIn':
      return status === 'ACTIVE' ? { allow: false, redirectTo: paths.lobby } : { allow: true };
    case 'active':
      return status === 'ACTIVE'
        ? { allow: true }
        : { allow: false, redirectTo: homePathFor(status) };
    case 'admin':
      if (status !== 'ACTIVE') {
        return { allow: false, redirectTo: homePathFor(status) };
      }
      return role === 'ADMIN' ? { allow: true } : { allow: false, redirectTo: paths.lobby };
  }
}

/**
 * 로그인 상태를 복원하다 난 오류가 서버 문제인지. 연결 실패·시간 초과(status 0)와 5xx만 서버 문제이고,
 * 503은 점검이다. 그 밖의 오류는 null(비회원과 같게 다룬다).
 */
export function serverProblem(error: unknown): 'maintenance' | 'unreachable' | null {
  if (!(error instanceof ApiError) || (error.status !== 0 && error.status < 500)) {
    return null;
  }
  return error.status === 503 ? 'maintenance' : 'unreachable';
}
