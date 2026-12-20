import type { AuthResponse } from './types';

type Listener = () => void;

/** 로그인이 끝난 이유. expired: Refresh 토큰이 만료·폐기됨, suspended: 계정이 정지됨. */
export type ExpiryReason = 'expired' | 'suspended';
type ExpiredListener = (reason: ExpiryReason) => void;

/**
 * 로그인 상태. Access 토큰은 XSS로 읽히지 않도록 localStorage가 아니라 메모리에만 둔다.
 * 새로고침하면 사라지지만 HttpOnly 쿠키의 Refresh 토큰으로 다시 받아 오므로(restoreSession) 괜찮다.
 */
export interface Session {
  getAuth(): AuthResponse | null;
  getAccessToken(): string | null;
  set(auth: AuthResponse): void;
  clear(): void;
  /** 로그인 상태가 바뀔 때마다 호출된다(React의 useSyncExternalStore에 그대로 쓸 수 있다). */
  subscribe(listener: Listener): () => void;
  /** Refresh 토큰까지 못 쓰게 되어 로그아웃 처리된 순간에만 호출된다(자발적 로그아웃은 해당 없음). */
  onExpired(listener: ExpiredListener): () => void;
  /** client가 부른다. 만료·정지로 인한 로그아웃 처리. */
  expire(reason?: ExpiryReason): void;
  /**
   * 만료 처리를 잠시 미룬다. 탈퇴처럼 서버가 응답하기 전에 토큰이 먼저 막히는 요청을 보낼 때 쓴다.
   * 돌려준 함수를 부르면 풀리고, 그사이 미뤄 둔 만료가 있으면 그때 처리한다(이미 로그아웃했으면 아무 일도 없다).
   */
  holdExpiry(): () => void;
}

export function createSession(): Session {
  let auth: AuthResponse | null = null;
  const listeners = new Set<Listener>();
  const expiredListeners = new Set<ExpiredListener>();

  const notify = () => listeners.forEach((l) => l());
  const clear = () => {
    if (auth) {
      auth = null;
      notify();
    }
  };

  let holds = 0;
  let deferred: ExpiryReason | null = null;

  function expire(reason: ExpiryReason = 'expired') {
    if (holds > 0) {
      deferred = reason;
      return;
    }
    const wasLoggedIn = auth !== null;
    clear();
    if (wasLoggedIn) {
      expiredListeners.forEach((l) => l(reason));
    }
  }

  return {
    getAuth: () => auth,
    getAccessToken: () => auth?.accessToken ?? null,
    set(next) {
      // 새 토큰을 받았으면 미뤄 둔 만료는 옛일이다.
      deferred = null;
      auth = next;
      notify();
    },
    clear,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    onExpired(listener) {
      expiredListeners.add(listener);
      return () => expiredListeners.delete(listener);
    },
    expire,
    holdExpiry() {
      holds += 1;
      return () => {
        holds -= 1;
        const reason = deferred;
        if (holds === 0 && reason) {
          deferred = null;
          expire(reason);
        }
      };
    },
  };
}
