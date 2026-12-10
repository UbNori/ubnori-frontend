import type { Transport, TransportHandlers } from '../transport';

/** 테스트용 전송 계층. 보낸 것과 구독한 것을 기록하고, 서버가 하는 일(연결됨, 닫힘, 메시지)을 손으로 흉내 낸다. */
export class FakeTransport implements Transport {
  /** `open`에 넘어온 토큰들. */
  opens: string[] = [];
  /** 구독한 주소(구독한 순서). */
  subscriptions: string[] = [];
  unsubscribed: string[] = [];
  published: { destination: string; body?: string }[] = [];
  /** 구독(`sub:`)과 전송(`pub:`)을 일어난 순서대로. 둘의 앞뒤 순서를 확인하는 데 쓴다. */
  log: string[] = [];
  closed = false;

  private handlers: TransportHandlers | null = null;
  private listeners = new Map<string, (body: string) => void>();

  open(token: string, handlers: TransportHandlers) {
    this.opens.push(token);
    this.handlers = handlers;
  }

  subscribe(destination: string, onBody: (body: string) => void) {
    this.subscriptions.push(destination);
    this.log.push(`sub:${destination}`);
    this.listeners.set(destination, onBody);
    return () => {
      this.unsubscribed.push(destination);
      this.listeners.delete(destination);
    };
  }

  publish(destination: string, body?: string) {
    this.published.push({ destination, body });
    this.log.push(`pub:${destination}`);
  }

  close() {
    this.closed = true;
  }

  /** 서버가 `CONNECTED`를 보냈다. */
  connected() {
    this.handlers?.onConnected();
  }

  /** 소켓이 닫혔다. ERROR 프레임이 왔으면 코드를 준다(유실됐으면 null). */
  closedBy(errorCode: string | null = null) {
    this.handlers?.onClosed({ errorCode });
  }

  /** 서버가 이 주소로 메시지를 보냈다. */
  deliver(destination: string, body: object | string) {
    this.listeners.get(destination)?.(typeof body === 'string' ? body : JSON.stringify(body));
  }

  /** 지금까지 보낸 것 중 이 주소로 간 것만. */
  sentTo(destination: string) {
    return this.published.filter((frame) => frame.destination === destination);
  }
}

export function fakeTransportFactory() {
  const instances: FakeTransport[] = [];
  return {
    instances,
    create: (): FakeTransport => {
      const transport = new FakeTransport();
      instances.push(transport);
      return transport;
    },
  };
}
