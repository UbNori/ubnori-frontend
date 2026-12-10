import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/shared/api';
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

afterEach(() => {
  vi.restoreAllMocks();
});

const match = {
  gameId: '3f6c0b6e-1d7a-4c52-9a0e-111111111111',
  mySeat: 1,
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

describe('빠른 대전 호출', () => {
  it('알맞은 메서드와 경로로 부른다', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ status: 'WAITING', waitedSeconds: 0 });
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ status: 'NONE', waitedSeconds: 0 });
    const get = vi.spyOn(api, 'get').mockResolvedValue({ status: 'NONE', waitedSeconds: 0 });

    await joinQueue();
    await leaveQueue();
    await getQueue();

    expect(post).toHaveBeenCalledWith('/api/matches/queue');
    expect(del).toHaveBeenCalledWith('/api/matches/queue');
    expect(get).toHaveBeenCalledWith('/api/matches/queue', { signal: undefined });
  });

  it('match가 없으면 null로, 있으면 그대로 돌려준다', async () => {
    vi.spyOn(api, 'post').mockResolvedValueOnce({ status: 'WAITING', waitedSeconds: 12 });
    expect(await joinQueue()).toEqual({ status: 'WAITING', waitedSeconds: 12, match: null });

    vi.spyOn(api, 'delete').mockResolvedValueOnce({ status: 'MATCHED', waitedSeconds: 0, match });
    expect(await leaveQueue()).toEqual({ status: 'MATCHED', waitedSeconds: 0, match });
  });

  it.each([[[]], [null], [{ status: '??' }], ['text'], [{ status: 'MATCHED' }]])(
    '예상 밖 응답 %j은 오류 없이 NONE으로 본다',
    async (body) => {
      vi.spyOn(api, 'get').mockResolvedValue(body);

      expect(await getQueue()).toEqual({ status: 'NONE', waitedSeconds: 0, match: null });
    },
  );
});

describe('친선전 방 호출', () => {
  it('알맞은 메서드와 경로로 부르고 코드는 인코딩한다', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ status: 'NONE' });
    const del = vi.spyOn(api, 'delete').mockResolvedValue({ status: 'NONE' });
    const get = vi.spyOn(api, 'get').mockResolvedValue({ status: 'NONE' });

    await createRoom();
    await joinRoom('K7M 2/X');
    await getMyRoom();
    await closeRoom();

    expect(post).toHaveBeenNthCalledWith(1, '/api/rooms');
    expect(post).toHaveBeenNthCalledWith(2, `/api/rooms/${encodeURIComponent('K7M 2/X')}/join`);
    expect(get).toHaveBeenCalledWith('/api/rooms/mine', { signal: undefined });
    expect(del).toHaveBeenCalledWith('/api/rooms/mine');
  });

  it('코드·남은 시간이 없으면 null로 다듬는다', async () => {
    vi.spyOn(api, 'post').mockResolvedValueOnce({
      status: 'OPEN',
      code: 'K7M2QX',
      expiresInSeconds: 583,
    });
    expect(await createRoom()).toEqual({
      status: 'OPEN',
      code: 'K7M2QX',
      expiresInSeconds: 583,
      match: null,
    });

    vi.spyOn(api, 'get').mockResolvedValueOnce({ status: 'OPEN' });
    expect(await getMyRoom()).toEqual({
      status: 'OPEN',
      code: null,
      expiresInSeconds: null,
      match: null,
    });

    vi.spyOn(api, 'get').mockResolvedValueOnce({ status: 'MATCHED', match });
    expect((await getMyRoom()).match).toEqual(match);
  });

  it('예상 밖 응답은 NONE으로 본다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue([]);

    expect(await getMyRoom()).toEqual({
      status: 'NONE',
      code: null,
      expiresInSeconds: null,
      match: null,
    });
  });
});

describe('초대 코드 규칙', () => {
  it('공백(전각·탭·줄바꿈 포함)을 모두 빼고 대문자로 바꾼다', () => {
    expect(normalizeRoomCode(' k7m 2qx ')).toBe('K7M2QX');
    expect(normalizeRoomCode('k7m\t2q\nx')).toBe('K7M2QX');
    expect(normalizeRoomCode('k7m　2qx')).toBe('K7M2QX');
  });

  it('31글자 알파벳 6자만 알맞은 모양이다', () => {
    expect(isRoomCodeShape('K7M2QX')).toBe(true);
    expect(isRoomCodeShape('ABCDEF')).toBe(true);
    expect(isRoomCodeShape('K7M2Q')).toBe(false);
    expect(isRoomCodeShape('K7M2QXA')).toBe(false);
    expect(isRoomCodeShape('')).toBe(false);
    for (const bad of ['I', 'L', 'O', '0', '1']) {
      expect(isRoomCodeShape(`K7M2Q${bad}`)).toBe(false);
    }
    expect(isRoomCodeShape('k7m2qx')).toBe(false);
  });
});
