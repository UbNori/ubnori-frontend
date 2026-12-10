import { describe, expect, it } from 'vitest';
import { toWebSocketUrl } from './stompTransport';

describe('toWebSocketUrl', () => {
  it('http는 ws로, https는 wss로 바꾸고 /ws를 붙인다', () => {
    expect(toWebSocketUrl('http://localhost:8080')).toBe('ws://localhost:8080/ws');
    expect(toWebSocketUrl('https://api.ubnori.kr')).toBe('wss://api.ubnori.kr/ws');
  });
});
