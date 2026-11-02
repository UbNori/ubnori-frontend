import { api, type AccountStatus, type AuthResponse } from '@/shared/api';
import { paths } from '@/app/paths';

export interface Credentials {
  email: string;
  password: string;
}

export interface SignupRequest extends Credentials {
  nickname: string;
}

/** 로그인하고 로그인 상태(Access 토큰)를 세션에 담는다. Refresh 토큰은 서버가 쿠키로 심는다. */
export async function login(credentials: Credentials): Promise<AuthResponse> {
  const auth = await api.post<AuthResponse>('/api/auth/login', trimEmail(credentials), {
    auth: false,
  });
  api.session.set(auth);
  return auth;
}

/**
 * 가입한 뒤 바로 로그인한다(가입 응답에는 토큰이 없다). 가입은 됐는데 이어진 로그인만 실패하면
 * 가입 실패로 보이지 않도록 오류를 던지지 않고 null을 돌려주며, 호출한 쪽이 로그인 화면으로 안내한다.
 */
export async function signup(request: SignupRequest): Promise<AuthResponse | null> {
  await api.post(
    '/api/auth/signup',
    { ...trimEmail(request), nickname: request.nickname },
    {
      auth: false,
    },
  );
  try {
    return await login(request);
  } catch {
    return null;
  }
}

/** 로그아웃. 서버 요청이 실패해도 이 기기의 로그인 상태는 반드시 지운다. */
export async function logout(): Promise<void> {
  try {
    await api.post('/api/auth/logout', undefined, { auth: false });
  } finally {
    api.session.clear();
  }
}

function trimEmail<T extends Credentials>(value: T): T {
  return { ...value, email: value.email.trim() };
}

/** 로그인 직후, 그리고 이미 로그인한 사람이 가입·로그인 화면에 왔을 때 보낼 화면. */
export function homePathFor(status: AccountStatus): string {
  switch (status) {
    case 'ACTIVE':
      return paths.lobby;
    case 'PENDING_VERIFICATION':
    case 'UNDER_REVIEW':
    case 'REJECTED':
      return paths.onboarding;
    case 'SUSPENDED':
      return paths.home;
  }
}
