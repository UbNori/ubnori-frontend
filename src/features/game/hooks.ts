import { useEffect } from 'react';
import { useGameConnection } from './connectionContext';

/** 이 화면이 보이는 동안 실시간 연결을 열어 둔다(로비·대기실). */
export function useRealtime(): void {
  const connection = useGameConnection();
  useEffect(() => connection.retain(), [connection]);
}

/** 이 판을 구독하고 최신 상태를 받아 둔다. 화면을 떠나면 판 구독을 풀고 연결을 놓는다. */
export function useGame(gameId: string): void {
  const connection = useGameConnection();
  useEffect(() => {
    const release = connection.retain();
    const leave = connection.joinGame(gameId);
    return () => {
      leave();
      release();
    };
  }, [connection, gameId]);
}
