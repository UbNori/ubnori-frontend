import { act, render as baseRender, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gameStore } from '../game/gameStore';
import type { MatchInfo } from '../game/protocol';
import { LobbyHome } from './LobbyHome';
import type { Lobby } from './useLobby';

afterEach(() => gameStore.getState().reset());

const render = (ui: ReactElement) => baseRender(<MemoryRouter>{ui}</MemoryRouter>);

const opponent: MatchInfo = {
  gameId: 'g1',
  mySeat: 0,
  opponent: {
    nickname: '새빛이',
    university: {
      id: 2,
      name: '새빛대학교',
      shortName: '새빛',
      primaryColor: '#1D4ED8',
      symbolUrl: null,
    },
    mascot: null,
  },
};

function lobbyOf(patch: Partial<Lobby> = {}): Lobby {
  return {
    phase: { kind: 'idle' },
    ongoing: null,
    busy: null,
    error: null,
    checked: true,
    connected: true,
    startQuick: vi.fn(),
    createRoom: vi.fn(),
    joinRoom: vi.fn(),
    cancel: vi.fn(),
    resume: vi.fn(),
    ...patch,
  };
}

describe('LobbyHome 랭킹 입구', () => {
  it('"랭킹 보기" 링크가 랭킹 화면으로 간다', () => {
    render(<LobbyHome lobby={lobbyOf()} />);

    expect(screen.getByRole('link', { name: '랭킹 보기' })).toHaveAttribute('href', '/ranking');
  });

  it('진행 중인 판이 있으면 링크를 보이지 않는다', () => {
    render(<LobbyHome lobby={lobbyOf({ ongoing: opponent })} />);

    expect(screen.queryByRole('link', { name: '랭킹 보기' })).toBeNull();
  });
});

describe('LobbyHome', () => {
  it('빠른 대전·방 만들기·코드 입장이 보이고 연결 안내는 없다', () => {
    render(<LobbyHome lobby={lobbyOf()} />);

    expect(screen.getByRole('heading', { name: '어떻게 시작할까요?' })).toHaveFocus();
    expect(screen.getByRole('button', { name: '빠른 대전' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '친선전 방 만들기' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '입장' })).toBeEnabled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('버튼이 알맞은 콜백을 부른다', async () => {
    const lobby = lobbyOf();
    render(<LobbyHome lobby={lobby} />);

    await userEvent.click(screen.getByRole('button', { name: '빠른 대전' }));
    await userEvent.click(screen.getByRole('button', { name: '친선전 방 만들기' }));

    expect(lobby.startQuick).toHaveBeenCalledTimes(1);
    expect(lobby.createRoom).toHaveBeenCalledTimes(1);
  });

  it('입력한 코드는 손대지 않고 그대로 넘긴다(정리는 훅이 한다)', async () => {
    const lobby = lobbyOf();
    render(<LobbyHome lobby={lobby} />);

    await userEvent.type(screen.getByLabelText('초대 코드'), ' k7m 2qx ');
    await userEvent.click(screen.getByRole('button', { name: '입장' }));

    expect(lobby.joinRoom).toHaveBeenCalledWith(' k7m 2qx ');
  });

  it('입력칸 속성: 대문자 자판, 자동완성 끔, 글자 수 상한 없음', () => {
    render(<LobbyHome lobby={lobbyOf()} />);

    const input = screen.getByLabelText('초대 코드');
    expect(input).toHaveAttribute('autocapitalize', 'characters');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('inputmode', 'text');
    expect(input).not.toHaveAttribute('maxlength');
  });

  it('Enter로도 입장한다(폼 제출)', async () => {
    const lobby = lobbyOf();
    render(<LobbyHome lobby={lobby} />);

    await userEvent.type(screen.getByLabelText('초대 코드'), 'K7M2QX{Enter}');

    expect(lobby.joinRoom).toHaveBeenCalledWith('K7M2QX');
  });

  it('연결 전에는 안내를 알림 영역에 말하고 모든 시작 버튼을 잠근다', () => {
    act(() => gameStore.getState().setConnection('connecting'));
    render(<LobbyHome lobby={lobbyOf({ connected: false })} />);

    expect(screen.getByRole('status')).toHaveTextContent('연결하는 중이에요');
    for (const name of ['빠른 대전', '친선전 방 만들기', '입장']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });

  it('재연결 중이면 다시 연결하는 중이라고 말한다', () => {
    act(() => gameStore.getState().setConnection('reconnecting'));
    render(<LobbyHome lobby={lobbyOf({ connected: false })} />);

    expect(screen.getByRole('status')).toHaveTextContent('다시 연결하는 중이에요');
  });

  it('연결이 닫혔으면 새로고침을 안내한다', () => {
    act(() => gameStore.getState().setConnection('closed'));
    render(<LobbyHome lobby={lobbyOf({ connected: false })} />);

    expect(screen.getByRole('status')).toHaveTextContent('연결이 닫혔어요. 새로고침해 주세요.');
  });

  it.each([
    ['quick', '빠른 대전'],
    ['create', '친선전 방 만들기'],
    ['join', '입장'],
  ] as const)('%s 동안 모든 시작 버튼이 잠기고 눌린 것만 로딩이다', (busy, loadingName) => {
    render(<LobbyHome lobby={lobbyOf({ busy })} />);

    for (const name of ['빠른 대전', '친선전 방 만들기', '입장']) {
      const button = screen.getByRole('button', { name: new RegExp(name) });
      expect(button).toBeDisabled();
      expect(button.getAttribute('aria-busy') === 'true').toBe(name === loadingName);
    }
  });

  it('진행 중인 판이 있으면 맨 위에 카드로 알리고 누르면 이어 간다', async () => {
    const lobby = lobbyOf({ ongoing: opponent });
    render(<LobbyHome lobby={lobby} />);

    expect(screen.getByText('진행 중인 판이 있어요')).toBeInTheDocument();
    expect(screen.getByText('새빛이')).toBeInTheDocument();
    expect(screen.getByText('새빛대학교')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '진행 중인 판으로' }));
    expect(lobby.resume).toHaveBeenCalledTimes(1);
  });

  it('진행 중인 판이 있으면 새로 시작하는 버튼은 잠긴다', () => {
    render(<LobbyHome lobby={lobbyOf({ ongoing: opponent })} />);

    for (const name of ['빠른 대전', '친선전 방 만들기', '입장']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(screen.getByRole('button', { name: '진행 중인 판으로' })).toBeEnabled();
  });

  it('오류는 폼 아래 알림으로 보인다', () => {
    render(<LobbyHome lobby={lobbyOf({ error: '없는 코드이거나 이미 닫힌 방이에요.' })} />);

    expect(screen.getByRole('alert')).toHaveTextContent('없는 코드이거나 이미 닫힌 방이에요.');
  });

  it('오류가 없으면 알림이 없다', () => {
    render(<LobbyHome lobby={lobbyOf()} />);

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
