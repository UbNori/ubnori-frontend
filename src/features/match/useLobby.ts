import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { errorMessage, isApiError } from '@/shared/api';
import { gameStore, useGameStore } from '../game/gameStore';
import { useRealtime } from '../game/hooks';
import type { MatchInfo } from '../game/protocol';
import {
  closeRoom,
  createRoom,
  getMyRoom,
  getQueue,
  isRoomCodeShape,
  joinQueue,
  joinRoom,
  leaveQueue,
  normalizeRoomCode,
} from './matchApi';

/** 기다리는 동안 서버에 짝이 지어졌는지 다시 묻는 간격. `MATCH_FOUND` 알림을 놓쳐도 판으로 가게 한다. */
export const POLL_MS = 3000;

export type LobbyPhase =
  | { kind: 'idle' }
  /** 빠른 대전 줄에 서 있다. `startedAt`은 로컬 시각(ms). */
  | { kind: 'queue'; startedAt: number }
  /** 친선전 방장이 손님을 기다린다. `expiresAt`이 null이면 판을 만드는 중이라 남은 시간을 모른다. */
  | { kind: 'room'; code: string; expiresAt: number | null };

export type LobbyBusy = 'quick' | 'create' | 'join' | 'cancel';

export interface Lobby {
  phase: LobbyPhase;
  /** 서버가 알려 준 진행 중인 판. 있으면 새로 시작할 수 없다. */
  ongoing: MatchInfo | null;
  /** 요청을 보내고 답을 기다리는 동작. 있는 동안 모든 시작·취소가 잠긴다. */
  busy: LobbyBusy | null;
  error: string | null;
  /** 들어올 때의 서버 확인(진행 중인 판·기다리던 줄/방)이 한 번 끝났다. 실패해도 끝난 것이다. */
  checked: boolean;
  /** 서버 연결과 구독이 끝났다(시작 요청을 보낼 수 있다). */
  connected: boolean;
  startQuick(): void;
  createRoom(): void;
  joinRoom(rawCode: string): void;
  /** 빠른 대전 줄에서 나오거나 내 방을 닫는다. */
  cancel(): void;
  /** 진행 중인 판으로 간다. */
  resume(): void;
}

const ALREADY_IN_GAME = new Set(['MATCH_ALREADY_IN_GAME', 'ROOM_ALREADY_IN_GAME']);
const isConnectedNow = () => gameStore.getState().connection === 'connected';

/**
 * 로비의 흐름: 빠른 대전 줄·친선전 방·코드 입장, 기다리는 동안의 확인과 재연결, 짝이 지어지면 판으로 이동.
 * 규칙(누구와 짝짓는지, 방이 언제 닫히는지)은 서버가 정하고 여기서는 응답을 따른다. 응답이 `MATCHED`면 어떤 요청이든
 * 판이 이미 만들어진 것이므로 그 판으로 간다.
 */
export function useLobby(): Lobby {
  useRealtime();
  const navigate = useNavigate();
  const connected = useGameStore((state) => state.connection === 'connected');
  const matchFound = useGameStore((state) => state.matchFound);

  const [phase, setPhaseState] = useState<LobbyPhase>({ kind: 'idle' });
  const [ongoing, setOngoingState] = useState<MatchInfo | null>(null);
  const [busy, setBusyState] = useState<LobbyBusy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  // 같은 틱의 두 번째 호출과 늦게 도착한 응답을 막으려고 최신 값을 ref로도 둔다.
  const phaseRef = useRef<LobbyPhase>(phase);
  const ongoingRef = useRef<MatchInfo | null>(null);
  const busyRef = useRef<LobbyBusy | null>(null);
  const entered = useRef(false);
  const mounted = useRef(false);

  const setPhase = useCallback((next: LobbyPhase) => {
    phaseRef.current = next;
    setPhaseState(next);
  }, []);
  const setOngoing = useCallback((next: MatchInfo | null) => {
    ongoingRef.current = next;
    setOngoingState(next);
  }, []);

  /** 판으로 간다. 짝 정보는 지우지 않고 남겨 판 화면이 상대 학교를 읽게 한다. 한 번만. */
  const enterGame = useCallback(
    (match: MatchInfo) => {
      if (entered.current) {
        return;
      }
      entered.current = true;
      if (gameStore.getState().matchFound?.gameId !== match.gameId) {
        gameStore.getState().setMatchFound(match);
      }
      navigate(paths.game(match.gameId));
    },
    [navigate],
  );

  // 들어올 때: 끝난 판의 짝 알림이 남아 있으면 비운다(그걸로 자동 이동하면 안 된다). 나갈 때: 줄에 선 채면 나온다.
  useEffect(() => {
    mounted.current = true;
    gameStore.getState().setMatchFound(null);
    return () => {
      mounted.current = false;
      if (phaseRef.current.kind === 'queue' && !entered.current) {
        leaveQueue().catch(() => {});
      }
    };
  }, []);

  /** 진행 중인 판, 기다리던 줄·방이 있는지 서버에 묻는다. 사용자가 이미 무언가 시작했다면 덮어쓰지 않는다. */
  const checkServer = useCallback(
    async (signal?: AbortSignal) => {
      const [queue, room] = await Promise.allSettled([getQueue(signal), getMyRoom(signal)]);
      if (signal?.aborted || !mounted.current || entered.current || busyRef.current) {
        return;
      }
      const q = queue.status === 'fulfilled' ? queue.value : null;
      const r = room.status === 'fulfilled' ? room.value : null;
      if (q?.status === 'MATCHED' || r?.status === 'MATCHED') {
        setOngoing(q?.match ?? r?.match ?? null);
      } else if (phaseRef.current.kind === 'idle') {
        if (q?.status === 'WAITING') {
          setPhase({ kind: 'queue', startedAt: Date.now() - q.waitedSeconds * 1000 });
        } else if (r?.status === 'OPEN' && r.code) {
          setPhase({
            kind: 'room',
            code: r.code,
            expiresAt: r.expiresInSeconds === null ? null : Date.now() + r.expiresInSeconds * 1000,
          });
        }
      }
    },
    [setOngoing, setPhase],
  );

  useEffect(() => {
    const controller = new AbortController();
    // 상태는 서버 응답을 기다린 뒤에만 바뀐다(효과 안에서 곧바로 바꾸지 않는다).
    // oxlint-disable-next-line react/set-state-in-effect
    void checkServer(controller.signal).then(() => {
      if (!controller.signal.aborted) {
        setChecked(true);
      }
    });
    return () => controller.abort();
  }, [checkServer]);

  // 짝 알림이 오면(기다리는 중이거나 요청 중일 때만) 판으로 간다.
  useEffect(() => {
    if (matchFound && (phase.kind !== 'idle' || busy !== null)) {
      enterGame(matchFound);
    }
  }, [matchFound, phase.kind, busy, enterGame]);

  /**
   * 줄에 선다. 이미 서 있어도 안전하다(처음 선 시각이 이어진다).
   * `background`는 사용자가 누른 게 아니라 확인·재연결이 다시 서는 경우다. 이 응답이 오기 전에 사용자가 취소했거나
   * 로비를 떠났다면 늦게 온 대기 응답으로 화면을 되살리지 않고, 서버에 남은 줄 항목을 다시 뺀다.
   */
  const stand = useCallback(
    async (background = false): Promise<boolean> => {
      const status = await joinQueue();
      if (entered.current) {
        return true;
      }
      if (!mounted.current) {
        if (status.status === 'WAITING') {
          leaveQueue().catch(() => {});
        }
        return true;
      }
      if (status.status === 'MATCHED' && status.match) {
        enterGame(status.match);
        return true;
      }
      if (status.status === 'WAITING') {
        if (background && (phaseRef.current.kind !== 'queue' || busyRef.current === 'cancel')) {
          leaveQueue().catch(() => {});
          return true;
        }
        if (phaseRef.current.kind !== 'queue') {
          setPhase({ kind: 'queue', startedAt: Date.now() - status.waitedSeconds * 1000 });
        }
        return true;
      }
      return false;
    },
    [enterGame, setPhase],
  );

  // 기다리는 동안 서버에 다시 묻는다(알림 유실 대비, 줄을 잃었는지 확인).
  const phaseKind = phase.kind;
  useEffect(() => {
    if (phaseKind === 'idle') {
      return;
    }
    let active = true;
    // 사용자가 취소·닫기를 보내는 동안엔 묻지 않는다. 그 사이의 확인이 줄을 다시 서거나 닫힘 오류를 만든다.
    // 응답을 기다리는 사이에 상황이 바뀌었는지(phaseRef는 화면 반영보다 먼저 바뀐다)도 다시 본다.
    const stale = () => !active || entered.current || phaseRef.current.kind !== phaseKind;
    const tick = async () => {
      if (busyRef.current) {
        return;
      }
      try {
        if (phaseKind === 'queue') {
          const status = await getQueue();
          if (stale()) {
            return;
          }
          if (status.status === 'MATCHED' && status.match) {
            enterGame(status.match);
          } else if (status.status === 'NONE' && isConnectedNow() && !busyRef.current) {
            await stand(true);
          }
        } else {
          const status = await getMyRoom();
          if (stale()) {
            return;
          }
          if (status.status === 'MATCHED' && status.match) {
            enterGame(status.match);
          } else if (status.status === 'NONE') {
            if (busyRef.current) {
              return;
            }
            setPhase({ kind: 'idle' });
            setError('방이 닫혔어요. 다시 만들어 주세요.');
          } else if (status.code) {
            setPhase({
              kind: 'room',
              code: status.code,
              expiresAt:
                status.expiresInSeconds === null
                  ? null
                  : Date.now() + status.expiresInSeconds * 1000,
            });
          }
        }
      } catch {
        // 일시적인 오류는 다음 확인에서 다시 본다.
      }
    };
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [phaseKind, enterGame, setPhase, stand]);

  // 연결이 끊겼다 돌아오면 서버가 줄에서 뺐을 수 있으므로 다시 선다(방은 남으므로 확인만 한다).
  const wasConnected = useRef(connected);
  useEffect(() => {
    if (
      connected &&
      !wasConnected.current &&
      phaseRef.current.kind === 'queue' &&
      !busyRef.current
    ) {
      stand(true).catch(() => {});
    }
    wasConnected.current = connected;
  }, [connected, stand]);

  /** 동작 하나를 실행한다. 이미 진행 중인 동작이 있으면 아무것도 하지 않는다. */
  const run = useCallback(
    async (kind: LobbyBusy, action: () => Promise<void>) => {
      if (busyRef.current) {
        return;
      }
      busyRef.current = kind;
      setBusyState(kind);
      setError(null);
      try {
        await action();
      } catch (failure) {
        if (mounted.current && !entered.current) {
          setError(errorMessage(failure));
          if (isApiError(failure) && ALREADY_IN_GAME.has(failure.code)) {
            busyRef.current = null;
            await checkServer();
          }
        }
      } finally {
        busyRef.current = null;
        if (mounted.current) {
          setBusyState(null);
        }
      }
    },
    [checkServer],
  );

  const canStart = () =>
    isConnectedNow() && phaseRef.current.kind === 'idle' && ongoingRef.current === null;

  return {
    phase,
    ongoing,
    busy,
    error,
    checked,
    connected,

    startQuick() {
      if (!canStart()) {
        return;
      }
      void run('quick', async () => {
        if (!(await stand())) {
          setError('줄에 서지 못했어요. 다시 시도해 주세요.');
        }
      });
    },

    createRoom() {
      if (!canStart()) {
        return;
      }
      void run('create', async () => {
        const status = await createRoom();
        if (!mounted.current || entered.current) {
          return;
        }
        if (status.status === 'MATCHED' && status.match) {
          enterGame(status.match);
        } else if (status.status === 'OPEN' && status.code) {
          setPhase({
            kind: 'room',
            code: status.code,
            expiresAt:
              status.expiresInSeconds === null ? null : Date.now() + status.expiresInSeconds * 1000,
          });
        } else {
          setError('방을 만들지 못했어요. 다시 시도해 주세요.');
        }
      });
    },

    joinRoom(rawCode) {
      const code = normalizeRoomCode(rawCode);
      if (!canStart() || busyRef.current) {
        return;
      }
      if (!isRoomCodeShape(code)) {
        setError('초대 코드는 영문·숫자 6자리예요.');
        return;
      }
      void run('join', async () => {
        const status = await joinRoom(code);
        if (!mounted.current || entered.current) {
          return;
        }
        if (status.status === 'MATCHED' && status.match) {
          enterGame(status.match);
        } else {
          setError('입장하지 못했어요. 코드를 다시 확인해 주세요.');
        }
      });
    },

    cancel() {
      const current = phaseRef.current;
      if (current.kind === 'idle') {
        return;
      }
      void run('cancel', async () => {
        const status = current.kind === 'queue' ? await leaveQueue() : await closeRoom();
        if (!mounted.current || entered.current) {
          return;
        }
        if (status.status === 'MATCHED' && status.match) {
          // 취소가 늦었다: 판이 이미 만들어졌다.
          enterGame(status.match);
        } else {
          setPhase({ kind: 'idle' });
        }
      });
    },

    resume() {
      if (ongoingRef.current) {
        enterGame(ongoingRef.current);
      }
    },
  };
}
