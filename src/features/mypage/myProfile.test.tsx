import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderRanking, testSchool } from '@/features/ranking/testing';
import { api, ApiError } from '@/shared/api';
import { MyProfile } from './MyProfile';

const approved = (over: Record<string, unknown> = {}) => ({
  accountStatus: 'ACTIVE',
  request: {
    id: 1,
    status: 'APPROVED',
    universityId: 2,
    universityName: '가야대학교',
    academicStatus: 'ENROLLED',
    ...over,
  },
});
const players = (me: unknown) => ({
  ranking: { items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 },
  me,
});
const found = [testSchool(2, { name: '가야대학교', shortName: '가야대' })];
const failure = () => {
  throw new ApiError(400, 'INVALID_INPUT', '잘못된 요청');
};

type Answer = () => unknown;
function serve(over: { verification?: Answer; ranking?: Answer; search?: Answer } = {}) {
  return vi.spyOn(api, 'get').mockImplementation(async (path) => {
    if (path === '/api/verifications/me') return (over.verification ?? (() => approved()))();
    if (path === '/api/rankings/users')
      return (over.ranking ?? (() => players({ rank: 3, mmr: 1032, games: 12 })))();
    return (over.search ?? (() => found))();
  });
}
const view = () => renderRanking(<MyProfile />, { nickname: '윷꾼' });
const section = () => screen.getByRole('region', { name: '내 정보' });
const badge = () => section().querySelector('.ub-school-badge');
const searched = (get: ReturnType<typeof serve>) =>
  get.mock.calls.some(([path]) => path === '/api/universities');

afterEach(() => vi.restoreAllMocks());

describe('MyProfile', () => {
  it('닉네임, 학교·학적 상태와 배지, 순위·MMR·판 수를 보인다', async () => {
    serve();
    view();

    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(await screen.findByText('내 순위 3위 · MMR 1032 · 반영 12판')).toBeInTheDocument();
    expect(screen.getByText('윷꾼')).toBeInTheDocument();
    await waitFor(() => expect(badge()).not.toBeNull());
  });

  it('신청이 없고 순위도 없으면 닉네임과 안내만 보인다', async () => {
    const get = serve({
      verification: () => ({ accountStatus: 'ACTIVE', request: null }),
      ranking: () => players({ rank: null, mmr: 1000, games: 0 }),
    });
    view();

    expect(await screen.findByText('아직 순위가 없어요')).toBeInTheDocument();
    expect(screen.getByText('윷꾼')).toBeInTheDocument();
    await waitFor(() => expect(section()).not.toHaveTextContent('불러오는 중'));
    expect(section()).not.toHaveTextContent(/null|undefined|0위|대학교/);
    expect(searched(get)).toBe(false);
  });

  it('승인되지 않은 신청의 학교는 보이지 않고 학교를 찾지도 않는다', async () => {
    const get = serve({ verification: () => approved({ status: 'SUBMITTED' }) });
    view();

    await screen.findByText(/내 순위 3위/);
    await waitFor(() => expect(section()).not.toHaveTextContent('불러오는 중'));
    expect(section()).not.toHaveTextContent('가야대학교');
    expect(searched(get)).toBe(false);
  });

  it('표에 없는 학적 상태면 학교 이름만 보인다', async () => {
    serve({ verification: () => approved({ academicStatus: 'EXPELLED' }) });
    view();

    expect(await screen.findByText('가야대학교')).toBeInTheDocument();
    expect(section()).not.toHaveTextContent('EXPELLED');
  });

  it('학교 검색이 실패해도 학교 이름은 보이고 배지만 없다', async () => {
    serve({ search: failure });
    view();

    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(badge()).toBeNull();
  });

  it('학교 현황만 실패하면 순위는 보이고, 다시 시도하면 학교가 나온다', async () => {
    let fail = true;
    serve({ verification: () => (fail ? failure() : approved()) });
    view();

    const retry = await screen.findByRole('button', { name: '내 학교 다시 시도' });
    expect(await screen.findByText(/내 순위 3위/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('불러오지 못했어요');
    fail = false;
    fireEvent.click(retry);
    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
  });

  it('순위만 실패하면 학교는 보이고, 다시 시도하면 순위가 나온다', async () => {
    let fail = true;
    serve({ ranking: () => (fail ? failure() : players({ rank: 3, mmr: 1032, games: 12 })) });
    view();

    const retry = await screen.findByRole('button', { name: '내 순위 다시 시도' });
    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    fail = false;
    fireEvent.click(retry);
    expect(await screen.findByText(/내 순위 3위/)).toBeInTheDocument();
  });

  it('현황 응답의 모양이 이상하면 실패로 다룬다', async () => {
    serve({ verification: () => [] });
    view();

    expect(await screen.findByRole('button', { name: '내 학교 다시 시도' })).toBeInTheDocument();
  });
});
