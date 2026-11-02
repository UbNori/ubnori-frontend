export type Role = 'USER' | 'ADMIN';

/**
 * Access 토큰(JWT)에 담긴 역할을 읽는다. 로그인 응답에는 역할이 없고 토큰의 role 클레임에만 있다.
 * 서명은 검증하지 않는다. 이 값은 메뉴·화면을 고르는 데만 쓰고, 실제 권한은 서버가 요청마다 DB로 판단한다.
 * 토큰이 없거나 읽을 수 없으면 null.
 */
export function roleFromAccessToken(token: string | null | undefined): Role | null {
  const payload = token?.split('.')[1];
  if (!payload) {
    return null;
  }
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    const role = (claims as { role?: unknown } | null)?.role;
    return role === 'ADMIN' || role === 'USER' ? role : null;
  } catch {
    return null;
  }
}
