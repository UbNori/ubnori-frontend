import { Client } from '@stomp/stompjs';
import { env } from '@/shared/config/env';
import type { Transport, TransportHandlers } from './transport';

/** API 서버 주소로 웹소켓 주소를 만든다(순정 웹소켓이라 `/ws`). */
export function toWebSocketUrl(apiBaseUrl: string): string {
  return `${apiBaseUrl.replace(/^http/, 'ws')}/ws`;
}

const HEARTBEAT_MS = 10_000;
/** 이 안에 연결되지 않으면 소켓을 닫고 재시도한다(연결이 진행되지 않고 매달리는 경우). */
const CONNECTION_TIMEOUT_MS = 10_000;

/**
 * `@stomp/stompjs`로 만든 전송 계층. 자동 재연결은 끈다(`reconnectDelay: 0`): 재연결은 연결 관리자가 새 토큰으로 직접 한다.
 * 토큰은 `CONNECT` 프레임의 헤더로만 보낸다(주소에 붙이면 접속 기록에 남는다).
 */
export function createStompTransport(): Transport {
  let client: Client | null = null;
  let closedByUs = false;

  return {
    open(token: string, handlers: TransportHandlers) {
      let errorCode: string | null = null;
      let notified = false;
      const next = new Client({
        brokerURL: toWebSocketUrl(env.apiBaseUrl),
        connectHeaders: { Authorization: `Bearer ${token}` },
        reconnectDelay: 0,
        connectionTimeout: CONNECTION_TIMEOUT_MS,
        // 하트비트가 끊기면 닫기 핸드셰이크를 기다리지 않고 소켓을 버린다. 반쯤 열린 망(모바일 전환, 절전)에서 재연결이 늦어지지 않게.
        discardWebsocketOnCommFailure: true,
        heartbeatIncoming: HEARTBEAT_MS,
        heartbeatOutgoing: HEARTBEAT_MS,
        onConnect: () => handlers.onConnected(),
        onStompError: (frame) => {
          errorCode = frame.headers.message ?? null;
        },
        onWebSocketClose: () => {
          if (closedByUs || notified) {
            return;
          }
          notified = true;
          handlers.onClosed({ errorCode });
        },
      });
      client = next;
      next.activate();
    },

    subscribe(destination, onBody) {
      const subscription = client?.subscribe(destination, (message) => onBody(message.body));
      return () => subscription?.unsubscribe();
    },

    publish(destination, body) {
      client?.publish({ destination, body });
    },

    close() {
      closedByUs = true;
      void client?.deactivate();
    },
  };
}
