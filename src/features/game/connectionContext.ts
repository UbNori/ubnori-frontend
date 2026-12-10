import { createContext, useContext } from 'react';
import type { GameConnection } from './connection';

export const ConnectionContext = createContext<GameConnection | null>(null);

export function useGameConnection(): GameConnection {
  const connection = useContext(ConnectionContext);
  if (!connection) {
    throw new Error('useGameConnection은 ConnectionProvider 안에서만 쓸 수 있습니다.');
  }
  return connection;
}
