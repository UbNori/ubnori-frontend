/** 연결 관리자가 기대는 전송 계층의 모양. 실제 구현은 STOMP(`stompTransport.ts`)이고 테스트는 가짜로 바꿔 끼운다. */

export interface TransportHandlers {
  /** STOMP `CONNECTED`를 받았다. 이 뒤에만 구독·전송할 수 있다. */
  onConnected(): void;
  /**
   * 연결이 닫혔다(정상·비정상 모두). 한 번의 연결 시도당 **최대 한 번**이고, `close()`로 우리가 닫은 경우에는 부르지 않는다.
   * 서버가 ERROR 프레임을 보냈다면 그 코드(`message` 헤더)를 담는다. 프레임이 유실되면 null이라서, 닫힘 자체가 신호다.
   */
  onClosed(info: { errorCode: string | null }): void;
}

export interface Transport {
  /** 이 토큰으로 연결을 연다. 한 `Transport`는 한 번만 연다. */
  open(token: string, handlers: TransportHandlers): void;
  /** 연결된 뒤에만 부른다. 돌려주는 함수로 구독을 푼다. */
  subscribe(destination: string, onBody: (body: string) => void): () => void;
  publish(destination: string, body?: string): void;
  /** 우리가 닫는다(`onClosed`를 부르지 않는다). */
  close(): void;
}
