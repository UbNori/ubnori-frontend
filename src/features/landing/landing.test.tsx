import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '@/features/university/api';
import { api, ApiError } from '@/shared/api';
import { env } from '@/shared/config/env';
import { member, renderRoutes } from '@/test/renderRoutes';
import { RankingPreview } from './RankingPreview';

const schools: University[] = [
  {
    id: 1,
    name: '샘플대학교 한울',
    shortName: '한울',
    primaryColor: '#C1272D',
    symbolUrl: '/api/universities/1/symbol?v=0123456789ab',
  },
  {
    id: 2,
    name: '샘플대학교 새빛',
    shortName: '새빛',
    primaryColor: '#1D4ED8',
    symbolUrl: null,
  },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('랜딩 소개', () => {
  it('서비스 소개와 규칙 요약(입학·진급·휴학·졸업)을 보여 준다', () => {
    renderRoutes('/');

    expect(
      screen.getByRole('heading', { level: 1, name: '우리 학교 이름 걸고, 윷 한 판' }),
    ).toBeInTheDocument();
    const rules = screen.getByRole('region', { name: '이렇게 놀아요' });
    const steps = within(rules)
      .getAllByRole('heading', { level: 3 })
      .map((h) => h.textContent);
    expect(steps).toEqual(['입학', '진급', '휴학', '졸업']);
  });

  it('비회원에게는 가입과 로그인으로 가는 링크를 보여 준다', () => {
    renderRoutes('/');

    const heroJoin = screen.getByRole('link', { name: '가입하고 우리 학교로 뛰기' });
    const closingJoin = screen.getByRole('link', { name: '가입하고 시작하기' });
    // 가입 전 화면의 가입 버튼은 주홍(brand)이다.
    for (const link of [heroJoin, closingJoin]) {
      expect(link).toHaveAttribute('href', '/signup');
      expect(link).toHaveClass('ub-btn--brand');
    }
    expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login');
  });

  it('첫 화면 머리에 제목이 있고, 상단에는 특정 학교를 넣지 않는다', () => {
    renderRoutes('/');
    const banner = screen.getByRole('banner');

    expect(
      within(banner).getByRole('heading', { level: 1, name: '우리 학교 이름 걸고, 윷 한 판' }),
    ).toBeInTheDocument();
    // 제목에도 "우리"가 있으므로 와펜 그림의 글자만 따로 확인한다.
    expect([...banner.querySelectorAll('svg text')].map((t) => t.textContent)).toEqual([
      '우리',
      '?',
    ]);
    expect(banner).not.toHaveTextContent(/한울|새빛|푸른/);
  });

  it('진급 순서를 다섯 단계로 보여 준다', () => {
    renderRoutes('/');
    const track = screen.getByRole('list', { name: '진급 순서' });

    expect(
      within(track)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['1학년', '2학년', '3학년', '4학년', '졸업']);
  });

  it.each(['PENDING_VERIFICATION', 'UNDER_REVIEW', 'REJECTED'] as const)(
    '%s 회원에게는 가입 버튼 없이 학적 인증을 이어가라고만 한다',
    (status) => {
      renderRoutes('/', { auth: member(status) });

      expect(screen.getByRole('link', { name: '학적 인증 이어가기' })).toHaveAttribute(
        'href',
        '/onboarding',
      );
      expect(screen.queryByRole('link', { name: /가입하고/ })).not.toBeInTheDocument();
    },
  );

  it('인증을 마친 회원에게는 로비로 가는 링크만 보여 준다', () => {
    renderRoutes('/', { auth: member('ACTIVE') });

    expect(screen.getByRole('link', { name: '로비로 가기' })).toHaveAttribute('href', '/lobby');
    expect(screen.queryByRole('link', { name: '가입하고 시작하기' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: '가입하고 우리 학교로 뛰기' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '로그인' })).not.toBeInTheDocument();
  });

  it('인증 전 회원에게는 학적 인증을 이어가라고 안내한다', () => {
    renderRoutes('/', { auth: member('UNDER_REVIEW') });

    expect(screen.getByRole('link', { name: '학적 인증 이어가기' })).toHaveAttribute(
      'href',
      '/onboarding',
    );
  });

  it('로그인 상태를 확인하는 동안은 가입 링크를 보여 주지 않는다', () => {
    renderRoutes('/', { status: 'loading' });

    expect(screen.queryByRole('link', { name: '가입하고 시작하기' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '로그인' })).not.toBeInTheDocument();
  });
});

describe('참여 학교', () => {
  afterEach(() => {
    env.showSchoolSymbols = false;
  });

  it('불러오는 동안 학교 칸 12개의 스켈레톤을 보인다', () => {
    vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}));
    renderRoutes('/');

    const section = screen.getByRole('region', { name: '참여 학교' });
    const status = within(section).getByRole('status');
    expect(status).toHaveTextContent('참여 학교를 불러오는 중');
    expect(status.querySelectorAll('.ub-skeleton--circle')).toHaveLength(12);
    expect(within(section).queryByRole('listitem')).not.toBeInTheDocument();
  });

  it('학교 목록을 로그인 없이 부르고 개수와 임시 아이콘 격자를 보여 준다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue(schools);
    renderRoutes('/');

    const section = await screen.findByRole('region', { name: '참여 학교 2곳' });
    const [first] = within(section).getAllByRole('listitem');
    // 교표 주소가 있어도 첫 글자 아이콘이고, 교표를 받아 오지 않는다.
    expect(within(first!).getByRole('img', { name: '샘플대학교 한울' })).toHaveTextContent('한');
    expect(section.querySelector('img')).toBeNull();
  });

  it('교표를 켜면 개수와 교표 격자를 보여 준다', async () => {
    env.showSchoolSymbols = true;
    const get = vi.spyOn(api, 'get').mockResolvedValue(schools);
    renderRoutes('/');

    const section = await screen.findByRole('region', { name: '참여 학교 2곳' });
    const [first, second] = within(section).getAllByRole('listitem');
    expect(document.querySelector('.ub-skeleton')).toBeNull();
    expect(first).toHaveAttribute('title', '샘플대학교 한울');
    expect(within(first!).getByRole('img', { name: '샘플대학교 한울' })).toHaveAttribute(
      'src',
      `${env.apiBaseUrl}${schools[0]!.symbolUrl}`,
    );
    // 심볼이 없는 학교의 와펜도 이름으로 읽히고, 마우스를 올리면 이름이 보인다.
    expect(second).toHaveAttribute('title', '샘플대학교 새빛');
    expect(within(second!).getByRole('img', { name: '샘플대학교 새빛' })).toHaveTextContent('새');
    expect(within(section).queryByText('샘플대학교 한울')).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/api/universities', expect.objectContaining({ auth: false }));
  });

  it('학교가 없으면 준비 중이라고 안내한다', async () => {
    vi.spyOn(api, 'get').mockResolvedValue([]);
    renderRoutes('/');

    expect(await screen.findByText(/참여 학교를 준비하고 있어요/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '참여 학교' })).toBeInTheDocument();
  });

  it('불러오지 못하면 이유를 알리고 다시 시도할 수 있다', async () => {
    const get = vi
      .spyOn(api, 'get')
      .mockRejectedValueOnce(new ApiError(400, 'INVALID_INPUT', '불러오지 못했습니다.'))
      .mockResolvedValue(schools);
    renderRoutes('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했습니다.');
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByRole('region', { name: '참여 학교 2곳' })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe('학교 랭킹 미리보기', () => {
  it('데이터가 없으면 곧 보인다고 안내한다', () => {
    render(<RankingPreview entries={[]} />);

    expect(screen.getByText(/대항전이 시작되면/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('순위와 점수를 순서대로 보여 준다', () => {
    render(
      <RankingPreview
        entries={[
          { schoolId: 2, schoolName: '새빛', score: 1200 },
          { schoolId: 1, schoolName: '한울', score: 980 },
        ]}
      />,
    );

    const rows = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(rows).toEqual(['1새빛1,200점', '2한울980점']);
  });
});
