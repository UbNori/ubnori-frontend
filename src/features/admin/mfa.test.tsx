import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, createQueryClient, type AuthResponse } from '@/shared/api';
import { member } from '@/test/renderRoutes';
import { AdminMfaGate } from './AdminMfaGate';
import { QrCode } from './QrCode';

afterEach(() => {
  vi.restoreAllMocks();
  api.session.clear();
});

const user = userEvent.setup();
const OTPAUTH = 'otpauth://totp/Ubnori:admin@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Ubnori';
const denied = (code: string) => new ApiError(403, code, '2단계 인증이 필요합니다.');
const adminAuth: AuthResponse = { ...member('ACTIVE'), accessToken: 'mfa-token' };

type ProbeResult = 'ready' | 'setup' | 'verify' | ApiError;

/**
 * 관리자 API를 흉내 낸다. 상태(probe)는 테스트가 바꿀 수 있어, 코드를 보낸 뒤 다시 확인하면 달라진 응답을 받는다.
 */
function mockServer(initial: ProbeResult) {
  const server = { probe: initial };
  const get = vi.spyOn(api, 'get').mockImplementation(async () => {
    const p = server.probe;
    if (p instanceof ApiError) throw p;
    if (p === 'setup') throw denied('MFA_SETUP_REQUIRED');
    if (p === 'verify') throw denied('MFA_REQUIRED');
    return { content: [] };
  });
  const post = vi.spyOn(api, 'post').mockImplementation(async (path: string) => {
    if (path === '/api/auth/mfa/setup') return { secret: 'JBSWY3DPEHPK3PXP', otpauthUri: OTPAUTH };
    server.probe = 'ready';
    return adminAuth;
  });
  return { server, get, post };
}

function renderGate(children = <h1>관리자 화면 안쪽</h1>, strict = false) {
  const client = createQueryClient();
  const router = createMemoryRouter(
    [{ element: <AdminMfaGate />, children: [{ path: '/admin', element: children }] }],
    { initialEntries: ['/admin'] },
  );
  const tree = (
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  render(strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { client };
}

const postedPaths = (post: ReturnType<typeof mockServer>['post']) =>
  post.mock.calls.map(([path]) => path);

describe('관리자 2단계 인증 문', () => {
  it('인증을 마쳤으면 안쪽 화면을 그대로 연다', async () => {
    mockServer('ready');
    renderGate();

    expect(await screen.findByRole('heading', { name: '관리자 화면 안쪽' })).toBeInTheDocument();
  });

  it('상태를 확인하는 동안에는 안쪽 화면을 보여 주지 않는다', () => {
    mockServer('ready');
    renderGate();

    expect(screen.queryByRole('heading', { name: '관리자 화면 안쪽' })).not.toBeInTheDocument();
  });

  it('상태를 확인하지 못하면 안쪽을 열지 않고 오류와 다시 시도를 보인다', async () => {
    mockServer(new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'));
    renderGate();

    expect(await screen.findByRole('alert')).toHaveTextContent('요청을 처리할 수 없습니다.');
    expect(screen.queryByRole('heading', { name: '관리자 화면 안쪽' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });

  it('등록 전이면 등록 화면을 보이고 안쪽은 열지 않는다', async () => {
    mockServer('setup');
    renderGate();

    expect(
      await screen.findByRole('heading', { level: 1, name: '2단계 인증 등록' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '관리자 화면 안쪽' })).not.toBeInTheDocument();
  });

  it('등록 이후 로그인에서는 코드 입력 화면을 보이고, 등록을 새로 시작하지 않는다', async () => {
    const { post } = mockServer('verify');
    renderGate();

    expect(
      await screen.findByRole('heading', { level: 1, name: '2단계 인증' }),
    ).toBeInTheDocument();
    expect(postedPaths(post)).not.toContain('/api/auth/mfa/setup');
  });
});

// 인증 화면은 가운데 흰 카드이고, 인증 코드 칸은 시안처럼 `000000` 안내가 있다.
describe('인증 화면 모양', () => {
  it.each([
    ['등록 화면', 'setup', '2단계 인증 등록'],
    ['코드 입력 화면', 'verify', '2단계 인증'],
  ] as const)('%s은 카드 안에 있고 코드 칸에 000000 안내가 있다', async (_name, state, title) => {
    mockServer(state);
    renderGate();

    await screen.findByRole('heading', { level: 1, name: title });
    expect(screen.getByRole('main')).toHaveClass('adm-card');
    expect(screen.getByLabelText('인증 코드')).toHaveAttribute('placeholder', '000000');
  });

  it('인증 상태를 확인하지 못한 화면도 카드 안에 있다', async () => {
    mockServer(new ApiError(400, 'INVALID_INPUT', '요청을 처리할 수 없습니다.'));
    renderGate();

    await screen.findByRole('heading', { level: 1, name: '관리자' });
    expect(screen.getByRole('main')).toHaveClass('adm-card');
  });
});

describe('등록 화면', () => {
  it('QR과 직접 입력용 비밀키(4글자씩)를 보여 주고, 한 번만 보인다는 경고를 한다', async () => {
    mockServer('setup');
    renderGate();

    expect(await screen.findByRole('img', { name: '2단계 인증 등록용 QR 코드' })).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/svg\+xml/),
    );
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    expect(screen.getByText(/한 번만/)).toBeInTheDocument();
  });

  it('개발 모드(StrictMode)에서도 등록 시작은 한 번만 요청한다(비밀키가 어긋나지 않게)', async () => {
    const { post } = mockServer('setup');
    renderGate(undefined, true);
    await screen.findByRole('img', { name: '2단계 인증 등록용 QR 코드' });

    expect(postedPaths(post).filter((p) => p === '/api/auth/mfa/setup')).toHaveLength(1);
  });

  it('QR을 그리는 데 외부로 아무 요청도 보내지 않는다', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    mockServer('setup');
    renderGate();
    await screen.findByRole('img', { name: '2단계 인증 등록용 QR 코드' });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('코드를 입력해 등록을 마치면 새 토큰으로 바꾸고 안쪽 화면을 연다', async () => {
    const { post } = mockServer('setup');
    const set = vi.spyOn(api.session, 'set');
    renderGate();

    await user.type(await screen.findByLabelText('인증 코드'), '123456');
    await user.click(screen.getByRole('button', { name: '등록 완료' }));

    expect(await screen.findByRole('heading', { name: '관리자 화면 안쪽' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/api/auth/mfa/enable', { code: '123456' });
    expect(set).toHaveBeenCalledWith(adminAuth);
  });

  it('등록 시작에 실패하면 오류와 다시 시도를 보인다', async () => {
    mockServer('setup');
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(503, 'UNKNOWN_ERROR', '서버에 문제가 생겼습니다.'),
    );
    renderGate();

    expect(await screen.findByRole('alert')).toHaveTextContent('서버에 문제가 생겼습니다.');
  });

  it('그 사이 이미 등록이 끝났다고 하면 코드 입력 화면으로 바꾼다', async () => {
    const { server } = mockServer('setup');
    vi.spyOn(api, 'post').mockImplementation(async () => {
      server.probe = 'verify';
      throw new ApiError(409, 'MFA_ALREADY_ENABLED', '이미 등록했습니다.');
    });
    renderGate();

    expect(
      await screen.findByRole('heading', { level: 1, name: '2단계 인증' }),
    ).toBeInTheDocument();
  });
});

describe('코드 입력', () => {
  it('6자리 숫자가 아니면 서버에 보내지 않고 안내한다', async () => {
    const { post } = mockServer('verify');
    renderGate();
    await screen.findByRole('heading', { level: 1, name: '2단계 인증' });

    await user.type(screen.getByLabelText('인증 코드'), '123');
    await user.click(screen.getByRole('button', { name: '확인' }));

    expect(screen.getByLabelText('인증 코드')).toHaveAccessibleDescription(
      expect.stringContaining('6자리 숫자를 입력해 주세요.'),
    );
    expect(postedPaths(post)).toEqual([]);
  });

  it('숫자 이외는 입력되지 않고, 붙여넣은 공백·하이픈은 버린다', async () => {
    mockServer('verify');
    renderGate();
    const input = await screen.findByLabelText('인증 코드');

    await user.click(input);
    await user.paste('12 34-56 78');

    expect(input).toHaveValue('123456');
  });

  it('코드를 확인하면 새 토큰으로 바꾸고 안쪽 화면을 연다', async () => {
    const { post } = mockServer('verify');
    const set = vi.spyOn(api.session, 'set');
    renderGate();

    await user.type(await screen.findByLabelText('인증 코드'), '654321');
    await user.click(screen.getByRole('button', { name: '확인' }));

    expect(await screen.findByRole('heading', { name: '관리자 화면 안쪽' })).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/api/auth/mfa/verify', { code: '654321' });
    expect(set).toHaveBeenCalledWith(adminAuth);
  });

  it('코드가 틀리면 칸에 서버 메시지를 보이고 비워서 다시 입력하게 한다', async () => {
    mockServer('verify');
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(400, 'INVALID_MFA_CODE', '인증 코드가 올바르지 않습니다.'),
    );
    renderGate();
    const input = await screen.findByLabelText('인증 코드');

    await user.type(input, '000000');
    await user.click(screen.getByRole('button', { name: '확인' }));

    await waitFor(() =>
      expect(input).toHaveAccessibleDescription(
        expect.stringContaining('인증 코드가 올바르지 않습니다.'),
      ),
    );
    expect(input).toHaveValue('');
    expect(screen.queryByRole('heading', { name: '관리자 화면 안쪽' })).not.toBeInTheDocument();
  });

  it('여러 번 틀려 잠기면 잠겼다고 알리고 안쪽은 열리지 않는다', async () => {
    mockServer('verify');
    vi.mocked(api.post).mockRejectedValue(
      new ApiError(429, 'MFA_LOCKED', '잠시 후 다시 시도해 주세요.'),
    );
    renderGate();

    await user.type(await screen.findByLabelText('인증 코드'), '111111');
    await user.click(screen.getByRole('button', { name: '확인' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('잠시 후 다시 시도해 주세요.');
    expect(screen.queryByRole('heading', { name: '관리자 화면 안쪽' })).not.toBeInTheDocument();
  });

  it('로그아웃 버튼으로 이 기기의 로그인을 끝낼 수 있다', async () => {
    mockServer('verify');
    const clear = vi.spyOn(api.session, 'clear');
    renderGate();

    await user.click(await screen.findByRole('button', { name: '로그아웃' }));

    await waitFor(() => expect(clear).toHaveBeenCalled());
  });
});

describe('인증이 중간에 풀릴 때', () => {
  it('안쪽 화면의 요청이 MFA_REQUIRED로 거절되면 코드 입력 화면으로 돌려보낸다', async () => {
    const { server } = mockServer('ready');
    function Inner() {
      const q = useQuery({
        queryKey: ['admin', 'verification-list'],
        queryFn: async () => {
          server.probe = 'verify';
          throw denied('MFA_REQUIRED');
        },
        retry: false,
      });
      return <h1>{q.isError ? '안쪽 오류' : '안쪽 로딩'}</h1>;
    }
    renderGate(<Inner />);

    expect(
      await screen.findByRole('heading', { level: 1, name: '2단계 인증' }),
    ).toBeInTheDocument();
  });
});

describe('QR 그림', () => {
  it('값이 다르면 다른 그림이고, 점 도형을 담은 SVG다', () => {
    const { rerender } = render(<QrCode value="otpauth://totp/a?secret=AAAA" label="QR" />);
    const first = screen.getByRole('img', { name: 'QR' }).getAttribute('src')!;
    rerender(<QrCode value="otpauth://totp/b?secret=BBBB" label="QR" />);
    const second = screen.getByRole('img', { name: 'QR' }).getAttribute('src')!;

    expect(first).not.toBe(second);
    const svg = decodeURIComponent(first.replace('data:image/svg+xml;charset=utf-8,', ''));
    expect(svg).toMatch(/^<svg [^>]*viewBox="-4 -4 /);
    expect(svg).toContain('<path d="M');
  });
});
