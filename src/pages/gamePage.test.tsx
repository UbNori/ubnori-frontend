import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paths } from '@/app/paths';
import type { GameConnection } from '@/features/game/connection';
import { ConnectionContext } from '@/features/game/connectionContext';
import { gameStore } from '@/features/game/gameStore';
import type { PieceInfo } from '@/features/game/protocol';
import { initialGameState, type GameState } from '@/features/game/reducer';
import { api, createQueryClient } from '@/shared/api';
import { GamePage } from './GamePage';

const GAME_ID = '3f6c0b6e-1d7a-4c52-9a0e-111111111111';

const on = (id: number, node: number): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const start = () => [0, 1, 2, 3].map(waiting);

function playing(over: Partial<GameState> = {}): GameState {
  return {
    ...initialGameState(GAME_ID),
    phase: 'playing',
    seq: 3,
    mySeat: 0,
    currentSeat: 0,
    turn: { pending: [], throwsLeft: 1, bonusThrows: 0 },
    sides: [start(), start()],
    connected: [true, true],
    ...over,
  };
}

function fakeConnection() {
  const leave = vi.fn();
  const release = vi.fn();
  const connection: GameConnection = {
    retain: vi.fn(() => release),
    joinGame: vi.fn(() => leave),
    sendThrow: vi.fn(() => true),
    sendMove: vi.fn(() => true),
    sendEmote: vi.fn(() => true),
    requestSync: vi.fn(),
    dispose: vi.fn(),
  };
  return { connection, leave, release };
}

function mount(path = `/game/${GAME_ID}`, { strict = false } = {}) {
  const fake = fakeConnection();
  const tree = (
    <QueryClientProvider client={createQueryClient()}>
      <ConnectionContext value={fake.connection}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/game/:gameId" element={<GamePage />} />
          </Routes>
        </MemoryRouter>
      </ConnectionContext>
    </QueryClientProvider>
  );
  const view = render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { ...fake, ...view };
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockImplementation(async (path) =>
    path === '/api/verifications/me' ? { accountStatus: 'ACTIVE', request: null } : [],
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  gameStore.getState().reset();
  api.session.clear();
});

describe('GamePage', () => {
  it('열면 주소의 판에 들어가고, 나가면 판과 연결을 놓는다', () => {
    const { connection, leave, release, unmount } = mount();

    expect(connection.retain).toHaveBeenCalled();
    expect(connection.joinGame).toHaveBeenCalledWith(GAME_ID);
    unmount();
    expect(leave).toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
  });

  it('개발 모드의 이중 마운트(StrictMode)에서도 들어간 만큼 놓는다', () => {
    const { connection, leave, unmount } = mount(`/game/${GAME_ID}`, { strict: true });
    const joined = vi.mocked(connection.joinGame).mock.calls.length;

    unmount();

    expect(joined).toBeGreaterThanOrEqual(1);
    expect(leave).toHaveBeenCalledTimes(joined);
  });

  it('상태를 받기 전에는 불러오는 중이라고 알린다', () => {
    mount();

    expect(screen.getByText('판을 불러오는 중이에요')).toBeInTheDocument();
  });

  it('다른 판의 상태가 남아 있어도 이 판의 것이 아니면 불러오는 중이다', () => {
    gameStore.setState({ game: { ...playing(), gameId: '다른 판' } });
    mount();

    expect(screen.getByText('판을 불러오는 중이에요')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '윷 던지기' })).toBeNull();
  });

  it('스냅샷을 끝내 못 받으면 안내하고, 다시 시도를 누르면 실패 표시를 지우고 다시 요청한다', () => {
    gameStore.setState({ game: initialGameState(GAME_ID), syncFailed: true });
    const { connection } = mount();

    expect(screen.getByText('판을 불러오지 못했어요.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(connection.requestSync).toHaveBeenCalledTimes(1);
    expect(gameStore.getState().syncFailed).toBe(false);
  });

  it('참가자가 아니거나 없는 판이면 이유와 로비 링크를 보인다', () => {
    gameStore.setState({ gameError: 'NOT_GAME_PLAYER' });
    const view = mount();

    expect(screen.getByText('이 판의 참가자가 아니에요.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '로비로' })).toHaveAttribute('href', paths.lobby);
    view.unmount();

    gameStore.setState({ gameError: 'GAME_NOT_FOUND' });
    mount();
    expect(screen.getByText('없는 판이에요. 주소를 확인해 주세요.')).toBeInTheDocument();
  });

  it('연결이 끊기면 띠로 알린다', () => {
    gameStore.setState({ game: playing(), connection: 'reconnecting' });
    mount();

    expect(screen.getAllByRole('status').map((node) => node.textContent)).toContain(
      '연결이 끊겨 다시 연결하는 중이에요',
    );
  });

  it('연결이 정상이면 띠가 없다', () => {
    gameStore.setState({ game: playing(), connection: 'connected' });
    mount();

    expect(screen.queryByText(/연결/)).toBeNull();
  });

  it('진행 중이면 던지기 버튼이 연결로 던지기를 보낸다', () => {
    gameStore.setState({ game: playing(), connection: 'connected' });
    const { connection } = mount();

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(connection.sendThrow).toHaveBeenCalledTimes(1);
  });

  it('방송을 기다리는 중(awaiting)에는 던지기가 잠긴다', () => {
    gameStore.setState({ game: playing(), connection: 'connected', awaiting: 'THROW' });
    const { connection } = mount();

    fireEvent.click(screen.getByRole('button', { name: '윷 던지기' }));

    expect(connection.sendThrow).not.toHaveBeenCalled();
  });

  it('쌓인 결과를 고르고 말을 누르면 그 결과와 말 번호를 연결로 보낸다', () => {
    gameStore.setState({
      game: playing({
        turn: { pending: ['DO', 'MO'], throwsLeft: 0, bonusThrows: 0 },
        sides: [[on(0, 7), on(1, 9), waiting(2), waiting(3)], start()],
      }),
      connection: 'connected',
    });
    const { connection } = mount();

    fireEvent.click(screen.getByRole('button', { name: '모 ×1' }));
    fireEvent.click(screen.getByRole('button', { name: '내 말 1개, 9번 칸, 눌러서 움직이기' }));

    expect(connection.sendMove).toHaveBeenCalledWith('MO', 1);
  });

  it('방송이 와서 상태가 바뀌면 화면이 따라 바뀐다', () => {
    gameStore.setState({ game: playing(), connection: 'connected' });
    mount();
    expect(screen.getByText('내 차례예요')).toBeInTheDocument();

    act(() => gameStore.setState({ game: playing({ currentSeat: 1, seq: 4 }) }));

    expect(screen.getByText('상대 차례예요')).toBeInTheDocument();
  });
});
