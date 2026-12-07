import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { University } from '@/features/university/api';
import { api, ApiError } from '@/shared/api';
import { member, renderRoutes } from '@/test/renderRoutes';

const hanul: University = {
  id: 1,
  name: '샘플대학교 한울',
  shortName: '한울',
  primaryColor: '#14213D',
  symbolUrl: '/api/universities/1/symbol?v=0123456789ab',
};
const saebit: University = {
  id: 2,
  name: '샘플대학교 새빛',
  shortName: '새빛',
  primaryColor: '#E4572E',
  symbolUrl: null,
};

afterEach(() => {
  vi.restoreAllMocks();
});

/** 약관 동의를 마친 인증 전 회원으로 학교 선택 단계를 연다. 학교 검색 결과는 검색어에 따라 달라진다. */
function openSchoolStep(
  search: (query: string | undefined) => University[] = () => [hanul, saebit],
) {
  const get = vi.spyOn(api, 'get').mockImplementation(async (path, options) => {
    if (path === '/api/consents/me') return { allAgreed: true, items: [] };
    return search(options?.query?.query as string | undefined);
  });
  renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });
  return get;
}

const nextButton = () => screen.getByRole('button', { name: '다음: 증명서 올리기' });

describe('학교와 학적 상태 선택', () => {
  it('참여 학교를 이름으로 고르게 하고 마스코트 줄은 없다', async () => {
    openSchoolStep();

    expect(await screen.findByRole('radio', { name: '샘플대학교 한울' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '샘플대학교 새빛' })).toBeInTheDocument();
    expect(screen.queryByText(/마스코트/)).not.toBeInTheDocument();
  });

  it('머리에 제목과 4단계 중 2단계가 있고, 학교를 고르면 그 학교 색이 된다', async () => {
    openSchoolStep();
    const title = await screen.findByRole('heading', { level: 1, name: '어느 학교 대표인가요?' });
    const banner = screen.getByRole('banner');

    expect(banner).toContainElement(title);
    expect(within(banner).getByRole('list', { name: '4단계 중 2단계' })).toBeInTheDocument();
    expect(banner).not.toHaveClass('ub-jacket--school');
    expect(screen.getAllByRole('link', { name: '윱놀이 홈' })).toHaveLength(1);

    await userEvent.click(await screen.findByLabelText(/샘플대학교 새빛/));

    expect(banner).toHaveClass('ub-jacket--school');
    expect(banner.style.getPropertyValue('--school-primary')).toBe('#E4572E');
  });

  it('검색어를 입력하면 잠시 뒤 그 검색어로 서버에 묻는다', async () => {
    const get = openSchoolStep((q) => (q === '새빛' ? [saebit] : [hanul, saebit]));
    await screen.findByLabelText(/샘플대학교 한울/);

    await userEvent.type(screen.getByLabelText('학교 이름 검색'), '새빛');

    await waitFor(() => expect(screen.queryByLabelText(/샘플대학교 한울/)).not.toBeInTheDocument());
    expect(screen.getByLabelText(/샘플대학교 새빛/)).toBeInTheDocument();
    // 글자마다 묻지 않고, 멈춘 뒤의 검색어로만 묻는다
    const asked = get.mock.calls
      .filter(([path]) => path === '/api/universities')
      .map(([, options]) => options?.query?.query);
    expect(asked).toEqual([undefined, '새빛']);
  });

  it('검색 결과가 없으면 안내한다', async () => {
    openSchoolStep((q) => (q ? [] : [hanul]));
    await screen.findByLabelText(/샘플대학교 한울/);

    await userEvent.type(screen.getByLabelText('학교 이름 검색'), '없는학교');

    expect(await screen.findByText(/"없는학교"에 맞는 학교가 없어요/)).toBeInTheDocument();
  });

  it('검색에 실패하면 오류와 다시 시도 버튼을 보인다', async () => {
    let fail = true;
    vi.spyOn(api, 'get').mockImplementation(async (path) => {
      if (path === '/api/consents/me') return { allAgreed: true, items: [] };
      if (fail) throw new ApiError(400, 'INVALID_INPUT', '검색어가 올바르지 않습니다.');
      return [hanul];
    });
    renderRoutes('/onboarding', { auth: member('PENDING_VERIFICATION') });

    expect(await screen.findByText('검색어가 올바르지 않습니다.')).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));

    expect(await screen.findByLabelText(/샘플대학교 한울/)).toBeInTheDocument();
  });

  it('학적 상태를 고르면 올려야 하는 서류를 알려 준다', async () => {
    openSchoolStep();
    await screen.findByLabelText(/샘플대학교 한울/);

    await userEvent.click(screen.getByLabelText('휴학'));
    expect(screen.getByText('휴학증명서')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('졸업'));
    expect(screen.getByText(/졸업증명서 \(학위증명서도/)).toBeInTheDocument();
  });

  it('아무것도 고르지 않고 넘어가면 항목별 오류를 보이고 넘어가지 않는다', async () => {
    openSchoolStep();
    await screen.findByLabelText(/샘플대학교 한울/);

    await userEvent.click(nextButton());

    expect(screen.getByText('학교를 골라 주세요.')).toBeInTheDocument();
    expect(screen.getByText('학적 상태를 골라 주세요.')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: '어느 학교 대표인가요?' }),
    ).toBeInTheDocument();
  });

  it('학교만 고르고 넘어가면 학적 상태 오류만 보인다', async () => {
    openSchoolStep();
    await userEvent.click(await screen.findByLabelText(/샘플대학교 한울/));

    await userEvent.click(nextButton());

    expect(screen.queryByText('학교를 골라 주세요.')).not.toBeInTheDocument();
    expect(screen.getByText('학적 상태를 골라 주세요.')).toBeInTheDocument();
  });

  it('둘 다 고르면 다음 단계로 가고, 이전으로 돌아오면 고른 값이 남아 있다', async () => {
    openSchoolStep();
    await userEvent.click(await screen.findByLabelText(/샘플대학교 새빛/));
    await userEvent.click(screen.getByLabelText('졸업'));

    await userEvent.click(nextButton());

    expect(
      await screen.findByRole('heading', { level: 1, name: '증명서를 올려 주세요' }),
    ).toBeInTheDocument();
    expect(screen.getByText('샘플대학교 새빛')).toBeInTheDocument();
    expect(screen.getByText(/졸업증명서 \(학위증명서도/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '이전' }));

    expect(await screen.findByLabelText(/샘플대학교 새빛/)).toBeChecked();
    expect(screen.getByLabelText('졸업')).toBeChecked();
  });

  it('고른 학교의 컬러를 이어지는 화면에 입힌다', async () => {
    openSchoolStep();
    const radio = await screen.findByLabelText(/샘플대학교 한울/);
    const themed = radio.closest('form')?.parentElement as HTMLElement;
    // 고르기 전에는 테마를 덮지 않고 토큰의 기본색(남색)을 쓴다.
    expect(themed.style.getPropertyValue('--school-primary')).toBe('');

    await userEvent.click(radio);

    expect(themed.style.getPropertyValue('--school-primary')).toBe('#14213D');
  });
});
