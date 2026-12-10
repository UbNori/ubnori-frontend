import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { GameBroadcast, MatchInfo, SnapshotMessage } from './protocol';
import { applyMessage, initialGameState, type GameState } from './reducer';

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'closed';
export type GameErrorCode = 'GAME_NOT_FOUND' | 'NOT_GAME_PLAYER';

export interface GameStoreState {
  connection: ConnectionStatus;
  /** 연결이 멈춘 이유(`closed`일 때). 서버 오류 코드이거나 `NO_SESSION`. */
  closedReason: string | null;
  /** 지금 보고 있는 판. 없으면 null. */
  game: GameState | null;
  /** 던지기·이동 요청을 보내고 방송을 기다리는 중(중복 요청을 막는다). */
  awaiting: 'THROW' | 'MOVE' | null;
  /** 판에 들어갈 수 없다는 서버의 답. 화면이 안내하고 로비로 보낸다. */
  gameError: GameErrorCode | null;
  /** 스냅샷을 여러 번 요청해도 받지 못했다. */
  syncFailed: boolean;
  /** 짝이 지어졌다는 알림(또는 응답). 로비·대기실이 받아 판으로 이동하고, 판 화면은 거기서 상대 학교를 읽는다. */
  matchFound: MatchInfo | null;

  setConnection(status: ConnectionStatus, reason?: string): void;
  joinGame(gameId: string): void;
  leaveGame(): void;
  /** 판의 메시지를 반영한다. 번호가 건너뛰어 서버에서 다시 받아야 하면 true. */
  receive(message: GameBroadcast | SnapshotMessage, receivedAt: number): boolean;
  setAwaiting(awaiting: 'THROW' | 'MOVE' | null): void;
  setGameError(code: GameErrorCode | null): void;
  setSyncFailed(failed: boolean): void;
  setMatchFound(match: MatchInfo | null): void;
  reset(): void;
}

const INITIAL = {
  connection: 'idle',
  closedReason: null,
  game: null,
  awaiting: null,
  gameError: null,
  syncFailed: false,
  matchFound: null,
} as const;

export function createGameStore() {
  return createStore<GameStoreState>()((set, get) => ({
    ...INITIAL,

    setConnection: (connection, reason) =>
      set({ connection, closedReason: connection === 'closed' ? (reason ?? null) : null }),

    joinGame: (gameId) =>
      set({ game: initialGameState(gameId), awaiting: null, gameError: null, syncFailed: false }),

    leaveGame: () => set({ game: null, awaiting: null, gameError: null, syncFailed: false }),

    receive: (message, receivedAt) => {
      const current = get().game;
      if (!current) {
        return false;
      }
      const { state, needsSync } = applyMessage(current, message, receivedAt);
      if (state === current) {
        return needsSync;
      }
      // 방송이 반영됐거나 서버 기준으로 다시 맞췄으면 기다리던 요청은 끝난 것이다.
      const settled = message.type === 'ACTION' || message.type === 'SNAPSHOT';
      set(settled ? { game: state, awaiting: null } : { game: state });
      return needsSync;
    },

    setAwaiting: (awaiting) => set({ awaiting }),
    setGameError: (gameError) => set({ gameError }),
    setSyncFailed: (syncFailed) => set({ syncFailed }),
    setMatchFound: (matchFound) => set({ matchFound }),
    reset: () => set({ ...INITIAL }),
  }));
}

export type GameStore = ReturnType<typeof createGameStore>;

/** 앱 전체가 쓰는 하나의 스토어. */
export const gameStore: GameStore = createGameStore();

export function useGameStore<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}
