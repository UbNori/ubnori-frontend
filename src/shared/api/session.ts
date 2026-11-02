import type { AuthResponse } from './types';

type Listener = () => void;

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
  onExpired(listener: Listener): () => void;
  /** client가 부른다. 만료로 인한 로그아웃 처리. */
  expire(): void;
}

export function createSession(): Session {
  let auth: AuthResponse | null = null;
  const listeners = new Set<Listener>();
  const expiredListeners = new Set<Listener>();

  const notify = () => listeners.forEach((l) => l());
  const clear = () => {
    if (auth) {
      auth = null;
      notify();
    }
  };

  return {
    getAuth: () => auth,
    getAccessToken: () => auth?.accessToken ?? null,
    set(next) {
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
    expire() {
      const wasLoggedIn = auth !== null;
      clear();
      if (wasLoggedIn) {
        expiredListeners.forEach((l) => l());
      }
    },
  };
}
