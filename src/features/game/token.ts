import { api } from '@/shared/api';

/** 만료가 이 안에 다가오면 연결하기 전에 새 토큰으로 바꾼다. */
const EXPIRY_MARGIN_MS = 60_000;

/** Access 토큰(JWT)의 만료 시각(epoch ms). 서명은 보지 않는다. 읽을 수 없으면 null. */
function expiryOf(token: string): number | null {
  const payload = token.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    const exp = (claims as { exp?: unknown } | null)?.exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * 웹소켓을 연결할 때 쓸 Access 토큰. 서버는 연결할 때만 토큰을 확인하므로 **연결할 때마다 새 토큰**을 쓴다.
 * 로그인하지 않았거나(토큰 없음) 재발급이 로그인 안 됨으로 끝나면 null. 네트워크·서버 오류는 던진다(로그인이 풀린 것이 아니다).
 * @param forceRefresh 서버가 지금 토큰을 거절했을 때(만료 시각과 상관없이 새로 받는다)
 */
export async function freshAccessToken(forceRefresh: boolean): Promise<string | null> {
  const current = api.session.getAccessToken();
  if (!current) {
    return null;
  }
  const expiry = expiryOf(current);
  const stale = expiry === null || expiry - Date.now() < EXPIRY_MARGIN_MS;
  if (!forceRefresh && !stale) {
    return current;
  }
  const renewed = await api.restoreSession();
  return renewed?.accessToken ?? null;
}
