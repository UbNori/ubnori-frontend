import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking, testSchoolEntry } from '@/features/ranking/testing';
import { api, ApiError, createQueryClient } from '@/shared/api';
import type { GameRecord, RecordState } from './recordApi';
import { useSchoolStanding } from './schoolStanding';

const record = (
  over: { mmrDelta?: number | null; schoolCounted?: boolean; mySeat?: number } = {},
): GameRecord => ({
  mode: 'QUICK',
  mySeat: over.mySeat ?? 0,
  players: [
    {
      seat: 0,
      nickname: '윷꾼검사',
      university: null,
      finishedPieces: 4,
      mmrDelta: over.mmrDelta === undefined ? 12 : over.mmrDelta,
      schoolCounted: over.schoolCounted ?? true,
    },
    {
      seat: 1,
      nickname: '봇상대',
      university: null,
      finishedPieces: 1,
      mmrDelta: -12,
      schoolCounted: true,
    },
  ],
});
const ready = (r: GameRecord = record()): RecordState => ({ status: 'ready', record: r });

const rankingBody = (me: unknown = testSchoolEntry(2, 3, { winRate: 0.6 })) => ({
  period: {
    kind: 'SEASON',
    start: '2026-09-30T15:00:00Z',
    end: '2026-12-31T15:00:00Z',
    minGames: 50,
  },
  ranking: [],
  me,
});

function Probe({ gameId, state }: { gameId: string; state: RecordState }) {
  const result = useSchoolStanding(gameId, state);
  return (
    <output data-testid="standing">
      {JSON.stringify({
        status: result.status,
        rank: result.standing?.rank ?? null,
        id: result.standing?.university.id ?? null,
        minGames: result.minGames,
      })}
    </output>
  );
}
const read = () => JSON.parse(screen.getByTestId('standing').textContent ?? '{}');
const rankingCalls = () =>
  vi.mocked(api.get).mock.calls.filter(([path]) => path === '/api/rankings/universities');

afterEach(() => vi.restoreAllMocks());

describe('useSchoolStanding', () => {
  it('반영된 판이면 시즌 순위를 한 번 불러 내 학교 줄을 돌려준다', async () => {
    let respond: (body: unknown) => void = () => {};
    vi.spyOn(api, 'get').mockImplementation(() => new Promise((resolve) => (respond = resolve)));

    renderRanking(<Probe gameId="g1" state={ready()} />);

    expect(read().status).toBe('loading');
    respond(rankingBody());
    await waitFor(() => expect(read().status).toBe('ready'));
    expect(read()).toMatchObject({ rank: 3, id: 2, minGames: 50 });
    expect(rankingCalls()).toHaveLength(1);
    expect(rankingCalls()[0][1]).toMatchObject({ query: { period: 'season' } });
  });

  it('요청이 나가지 않는 경우는 idle이다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(rankingBody());
    const cases: RecordState[] = [
      { status: 'idle', record: null },
      { status: 'loading', record: null },
      { status: 'unavailable', record: null },
      ready(record({ mmrDelta: null })),
      ready(record({ schoolCounted: false })),
      ready(record({ mySeat: 5 })),
    ];

    for (const state of cases) {
      const view = renderRanking(<Probe gameId="g1" state={state} />);
      expect(read().status).toBe('idle');
      view.unmount();
    }

    expect(rankingCalls()).toHaveLength(0);
  });

  it('응답에 me가 없으면 ready이고 standing은 없다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(rankingBody(null));

    renderRanking(<Probe gameId="g1" state={ready()} />);

    await waitFor(() => expect(read().status).toBe('ready'));
    expect(read()).toMatchObject({ rank: null, id: null, minGames: 50 });
  });

  it('순위 없는 내 학교(rank null)는 그대로 돌려준다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(rankingBody(testSchoolEntry(2, null, { games: 1 })));

    renderRanking(<Probe gameId="g1" state={ready()} />);

    await waitFor(() => expect(read().status).toBe('ready'));
    expect(read()).toMatchObject({ rank: null, id: 2 });
  });

  it('오류면 unavailable이다(4xx는 다시 부르지 않는다)', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new ApiError(403, 'FORBIDDEN', '권한이 없어요.'));

    renderRanking(<Probe gameId="g1" state={ready()} />);

    await waitFor(() => expect(read().status).toBe('unavailable'));
    expect(rankingCalls()).toHaveLength(1);
  });

  it('모양이 이상한 응답은 unavailable이다(다시 부르지 않는다)', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ ranking: 'x' });

    renderRanking(<Probe gameId="g1" state={ready()} />);

    await waitFor(() => expect(read().status).toBe('unavailable'));
    expect(rankingCalls()).toHaveLength(1);
  });

  it('랭킹 화면에서 30초 안에 받아 둔 값을 쓰지 않고 새로 부른다', async () => {
    const client = createQueryClient();
    client.setQueryData(['ranking', 'schools', 1, 'season'], {
      start: null,
      end: null,
      minGames: 50,
      entries: [],
      me: testSchoolEntry(2, 9),
    });
    vi.spyOn(api, 'get').mockResolvedValue(rankingBody(testSchoolEntry(2, 3)));

    renderRanking(<Probe gameId="g1" state={ready()} />, { client });

    await waitFor(() => expect(read().status).toBe('ready'));
    expect(read().rank).toBe(3);
    expect(rankingCalls()).toHaveLength(1);
  });

  it('다른 회원·다른 판의 결과가 섞이지 않는다', async () => {
    const client = createQueryClient();
    vi.spyOn(api, 'get').mockResolvedValue(rankingBody(testSchoolEntry(2, 3)));
    const first = renderRanking(<Probe gameId="g1" state={ready()} />, { client, userId: 1 });
    await waitFor(() => expect(read().status).toBe('ready'));
    first.unmount();
    vi.mocked(api.get)
      .mockReset()
      .mockResolvedValue(rankingBody(testSchoolEntry(7, 1)));

    const otherUser = renderRanking(<Probe gameId="g1" state={ready()} />, { client, userId: 2 });
    await waitFor(() => expect(read()).toMatchObject({ status: 'ready', id: 7 }));
    otherUser.unmount();

    renderRanking(<Probe gameId="g2" state={ready()} />, { client, userId: 1 });
    await waitFor(() => expect(read()).toMatchObject({ status: 'ready', id: 7 }));
    expect(rankingCalls()).toHaveLength(2);
  });
});
