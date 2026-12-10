import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/shared/api';
import { useToast } from '@/shared/ui';
import { createGameConnection, type GameConnectionOptions } from './connection';
import { ConnectionContext } from './connectionContext';
import { gameStore } from './gameStore';
import { createStompTransport } from './stompTransport';
import { freshAccessToken } from './token';

interface ConnectionProviderProps {
  children: ReactNode;
  /** 테스트에서 가짜 전송 계층·토큰으로 바꿔 끼운다. */
  connectionOptions?: Partial<
    Pick<GameConnectionOptions, 'createTransport' | 'getToken' | 'session' | 'now'>
  >;
}

/**
 * 앱 전체가 하나의 실시간 연결을 나눠 쓰게 한다. 연결은 `useRealtime`/`useGame`을 쓰는 화면이 있는 동안만 열려 있다.
 * 앱이 사는 동안 사라지지 않으므로 따로 정리하지 않는다(개발 모드의 이중 마운트에서 정리해 버리면 되살릴 수 없다).
 */
export function ConnectionProvider({ children, connectionOptions }: ConnectionProviderProps) {
  const toast = useToast();
  const [connection] = useState(() =>
    createGameConnection({
      createTransport: createStompTransport,
      getToken: freshAccessToken,
      session: api.session,
      ...connectionOptions,
      store: gameStore,
      notify: (message, tone) => toast.show(message, tone),
    }),
  );

  // 연결이 쓰이지 않는 화면(내 정보·관리자)에서 로그아웃해도 짝 알림·판 상태가 다음 사람에게 남지 않게 한다.
  // (연결 객체는 쓰는 곳이 있는 동안만 세션을 지켜본다.)
  const session = connectionOptions?.session ?? api.session;
  useEffect(
    () =>
      session.subscribe(() => {
        if (!session.getAuth()) {
          gameStore.getState().reset();
        }
      }),
    [session],
  );

  return <ConnectionContext value={connection}>{children}</ConnectionContext>;
}
