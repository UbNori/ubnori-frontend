import { beforeEach, describe, expect, it, vi } from 'vitest';

const created: Record<string, unknown>[] = [];

vi.mock('@stomp/stompjs', () => ({
  Client: class {
    constructor(config: Record<string, unknown>) {
      created.push(config);
    }
    activate() {}
    deactivate() {
      return Promise.resolve();
    }
  },
}));

const { createStompTransport, toWebSocketUrl } = await import('./stompTransport');

describe('toWebSocketUrl', () => {
  it('http는 ws로, https는 wss로 바꾸고 /ws를 붙인다', () => {
    expect(toWebSocketUrl('http://localhost:8080')).toBe('ws://localhost:8080/ws');
    expect(toWebSocketUrl('https://api.ubnori.kr')).toBe('wss://api.ubnori.kr/ws');
  });
});

describe('createStompTransport 설정', () => {
  beforeEach(() => {
    created.length = 0;
  });

  it('자동 재연결은 끄고(연결 관리자가 한다), 끊긴 망·매달린 연결을 빨리 알아채도록 설정한다', () => {
    createStompTransport().open('tok', { onConnected() {}, onClosed() {} });

    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      reconnectDelay: 0,
      discardWebsocketOnCommFailure: true,
      connectionTimeout: 10_000,
      connectHeaders: { Authorization: 'Bearer tok' },
    });
  });
});
