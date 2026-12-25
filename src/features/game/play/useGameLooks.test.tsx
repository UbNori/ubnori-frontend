import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '@/features/university/api';
import type { MyVerification } from '@/features/onboarding/statusApi';
import { api, ApiError, createQueryClient } from '@/shared/api';
import { gameStore } from '../gameStore';
import type { MatchFoundMessage } from '../protocol';
import { useGameLooks } from './useGameLooks';

afterEach(() => {
  vi.restoreAllMocks();
  gameStore.getState().reset();
  api.session.clear();
});

const hanul: University = {
  id: 1,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#C1272D',
  symbolUrl: '/api/universities/1/symbol?v=a',
};
const saebit: University = {
  id: 2,
  name: '샘플대학교 새빛',
  shortName: '새빛',
  primaryColor: '#1D4ED8',
  symbolUrl: null,
};

const approved: MyVerification = {
  accountStatus: 'ACTIVE',
  current: { universityId: 1, universityName: hanul.name, academicStatus: 'ENROLLED' },
  request: {
    id: 5,
    type: 'INITIAL',
    status: 'APPROVED',
    universityId: 1,
    universityName: hanul.name,
    academicStatus: 'ENROLLED',
    submittedAt: '2026-11-07T03:00:00Z',
    reviewedAt: '2026-11-08T03:00:00Z',
    rejectReason: null,
    rejectMemo: null,
  },
};

function mockServer(me: MyVerification | ApiError, schools: University[] = [hanul]) {
  vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/universities') {
      return schools;
    }
    if (path === '/api/verifications/me') {
      if (me instanceof ApiError) {
        throw me;
      }
      return me;
    }
    throw new Error(`예상하지 못한 요청: ${String(path)}`);
  });
}

const match = (gameId: string): MatchFoundMessage => ({
  type: 'MATCH_FOUND',
  gameId,
  mySeat: 0,
  firstSeat: 0,
  mode: 'FRIENDLY',
  opponent: { nickname: '새빛이', university: saebit, mascot: null },
});

function look(game: { gameId: string; mySeat: number | null }) {
  const client = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useGameLooks(game), { wrapper });
}

describe('useGameLooks', () => {
  it('내 학교는 승인된 신청에서, 상대 학교는 이 판의 짝 알림에서 얻어 자리에 맞춘다', async () => {
    mockServer(approved);
    gameStore.getState().setMatchFound(match('g1'));

    const { result } = look({ gameId: 'g1', mySeat: 1 });

    await waitFor(() => expect(result.current[1]?.shortName).toBe('한울'));
    expect(result.current[1]?.symbolUrl).toBe(hanul.symbolUrl);
    expect(result.current[0]?.shortName).toBe('새빛');
  });

  it('다른 판의 짝 알림은 상대 학교로 쓰지 않는다', async () => {
    mockServer(approved);
    gameStore.getState().setMatchFound(match('다른 판'));

    const { result } = look({ gameId: 'g1', mySeat: 0 });

    await waitFor(() => expect(result.current[0]?.shortName).toBe('한울'));
    expect(result.current[1]).toBeNull();
  });

  it('내 자리를 모르면 둘 다 null이다', () => {
    mockServer(approved);
    gameStore.getState().setMatchFound(match('g1'));

    const { result } = look({ gameId: 'g1', mySeat: null });

    expect(result.current).toEqual([null, null]);
  });

  it('변경 신청이 대기 중이어도 내 학교는 current의 학교다', async () => {
    mockServer({
      ...approved,
      // 신청의 학교를 일부러 다르게 둔다. 내 학교를 current에서 읽는지 가리려는 값이다.
      request: {
        ...approved.request!,
        type: 'STATUS_CHANGE',
        status: 'SUBMITTED',
        universityId: 99,
        universityName: '신청서대학교',
      },
    });

    const { result } = look({ gameId: 'g1', mySeat: 0 });

    await waitFor(() => expect(result.current[0]?.shortName).toBe(hanul.shortName));
  });

  it('current가 없으면 신청이 있어도 내 학교는 null이다', async () => {
    mockServer({ ...approved, current: null });

    const { result } = look({ gameId: 'g1', mySeat: 0 });

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/api/verifications/me', expect.anything()),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(api.get).not.toHaveBeenCalledWith('/api/universities', expect.anything());
    expect(result.current[0]).toBeNull();
  });

  it('신청이 없으면 내 학교는 null이고 상대 학교는 그대로다', async () => {
    mockServer({ accountStatus: 'ACTIVE', current: null, request: null });
    gameStore.getState().setMatchFound(match('g1'));

    const { result } = look({ gameId: 'g1', mySeat: 0 });

    await waitFor(() => expect(result.current[1]?.shortName).toBe('새빛'));
    expect(result.current[0]).toBeNull();
  });

  it('학교를 찾지 못하거나 조회가 실패해도 내 학교는 null이고 오류를 던지지 않는다', async () => {
    mockServer(approved, [saebit]);
    const missing = look({ gameId: 'g1', mySeat: 0 });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/api/universities', expect.anything()),
    );
    expect(missing.result.current[0]).toBeNull();
    missing.unmount();

    mockServer(new ApiError(500, 'INTERNAL_ERROR', '서버 오류'));
    const failing = look({ gameId: 'g1', mySeat: 0 });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/api/verifications/me', expect.anything()),
    );
    expect(failing.result.current).toEqual([null, null]);
  });
});
