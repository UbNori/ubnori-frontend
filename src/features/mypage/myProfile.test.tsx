import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rejectReasonText } from '@/features/onboarding/rejectReason';
import { renderRanking, testSchool } from '@/features/ranking/testing';
import { api, ApiError } from '@/shared/api';
import { MyProfile } from './MyProfile';

const mySchool = { universityId: 2, universityName: '가야대학교', academicStatus: 'ENROLLED' };
const approved = (over: Record<string, unknown> = {}) => ({
  accountStatus: 'ACTIVE',
  current: { ...mySchool, ...over },
  request: { id: 1, type: 'INITIAL', status: 'APPROVED', ...mySchool, ...over },
});
/** 승인을 마친 회원(재학)이 휴학으로 바꾸겠다고 신청한 현황. */
const changing = (over: Record<string, unknown> = {}) => ({
  accountStatus: 'ACTIVE',
  current: mySchool,
  request: {
    id: 9,
    type: 'STATUS_CHANGE',
    status: 'SUBMITTED',
    ...mySchool,
    academicStatus: 'ON_LEAVE',
    submittedAt: '2026-12-25T03:00:00Z',
    rejectReason: null,
    rejectMemo: null,
    ...over,
  },
});
const changeLink = () => screen.queryByRole('link', { name: '학적 상태 바꾸기' });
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
const never = () => new Promise<never>(() => {});
const searched = (get: ReturnType<typeof serve>) =>
  get.mock.calls.some(([path]) => path === '/api/universities');

afterEach(() => vi.restoreAllMocks());

describe('MyProfile', () => {
  it('학교와 순위를 불러오는 동안 줄마다 막대를 보인다', () => {
    serve({ verification: never, ranking: never });
    view();

    expect(screen.getAllByText('불러오는 중이에요')).toHaveLength(2);
    expect(section().querySelectorAll('.ub-skeleton--bar')).toHaveLength(2);
  });

  it('순위만 늦으면 순위 줄만 스켈레톤이다', async () => {
    serve({ ranking: never });
    view();

    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(section().querySelectorAll('.ub-skeleton--bar')).toHaveLength(1);
  });

  it('닉네임, 학교·학적 상태와 배지, 순위·MMR·판 수를 보인다', async () => {
    serve();
    view();

    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(await screen.findByText('내 순위 3위 · MMR 1032 · 반영 12판')).toBeInTheDocument();
    expect(screen.getByText('윷꾼')).toBeInTheDocument();
    await waitFor(() => expect(badge()).not.toBeNull());
    expect(document.querySelector('.ub-skeleton')).toBeNull();
  });

  it('신청이 없고 순위도 없으면 닉네임과 안내만 보인다', async () => {
    const get = serve({
      verification: () => ({ accountStatus: 'ACTIVE', current: null, request: null }),
      ranking: () => players({ rank: null, mmr: 1000, games: 0 }),
    });
    view();

    expect(await screen.findByText('아직 순위가 없어요')).toBeInTheDocument();
    expect(screen.getByText('윷꾼')).toBeInTheDocument();
    await waitFor(() => expect(section()).not.toHaveTextContent('불러오는 중'));
    expect(section()).not.toHaveTextContent(/null|undefined|0위|대학교/);
    expect(searched(get)).toBe(false);
  });

  it('current가 없으면 신청의 학교를 내 학교로 보이지 않고, 바꾸기 링크도 없다', async () => {
    const get = serve({
      verification: () => ({ ...approved({ status: 'SUBMITTED' }), current: null }),
    });
    view();

    await screen.findByText(/내 순위 3위/);
    await waitFor(() => expect(section()).not.toHaveTextContent('불러오는 중'));
    expect(section()).not.toHaveTextContent('가야대학교');
    expect(changeLink()).toBeNull();
    expect(searched(get)).toBe(false);
  });

  it('바꿀 수 있으면 학적 상태 바꾸기 링크가 있다', async () => {
    serve();
    view();

    expect(await screen.findByRole('link', { name: '학적 상태 바꾸기' })).toHaveAttribute(
      'href',
      '/me/academic-status',
    );
    expect(section()).not.toHaveTextContent(/심사 중|반려/);
  });

  it('변경 대기 중에도 지금 학교·상태를 보이고 재학 → 휴학을 알린다', async () => {
    serve({ verification: () => changing() });
    view();

    expect(await screen.findByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(screen.getByText('학적 상태 변경 심사 중')).toBeInTheDocument();
    expect(screen.getByText('재학 → 휴학')).toBeInTheDocument();
    expect(section()).toHaveTextContent('신청한 때');
    expect(changeLink()).toBeNull();
  });

  it('변경이 반려되면 사유·설명과 다시 신청 링크를 보인다', async () => {
    serve({
      verification: () =>
        changing({ status: 'REJECTED', rejectReason: 'UNREADABLE', rejectMemo: '흐릿해요' }),
    });
    view();

    expect(await screen.findByText('학적 상태 변경이 반려됐어요')).toBeInTheDocument();
    expect(screen.getByText(rejectReasonText.UNREADABLE)).toBeInTheDocument();
    expect(screen.getByText('설명: 흐릿해요')).toBeInTheDocument();
    expect(screen.getByText('가야대학교 · 재학')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '다시 신청' })).toHaveAttribute(
      'href',
      '/me/academic-status',
    );
    expect(changeLink()).toBeNull();
  });

  it('승인된 변경 신청은 따로 안내하지 않는다', async () => {
    serve({
      verification: () => ({
        ...changing({ status: 'APPROVED' }),
        current: { ...mySchool, academicStatus: 'ON_LEAVE' },
      }),
    });
    view();

    expect(await screen.findByText('가야대학교 · 휴학')).toBeInTheDocument();
    expect(section()).not.toHaveTextContent(/심사 중|→/);
    expect(changeLink()).not.toBeNull();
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
