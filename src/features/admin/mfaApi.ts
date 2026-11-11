import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError, type AuthResponse } from '@/shared/api';

/** 관리자 2단계 인증(TOTP)의 지금 상태. */
export type MfaState =
  /** 인증을 마쳐 관리자 API를 쓸 수 있다. */
  | 'ready'
  /** 아직 인증 앱을 등록하지 않았다(등록 화면). */
  | 'setup'
  /** 등록은 했지만 이 로그인에서 코드를 입력하지 않았다(코드 입력 화면). */
  | 'verify';

export const mfaStateKey = ['admin', 'mfa-state'] as const;
export const mfaSetupKey = ['admin', 'mfa-setup'] as const;

/**
 * 관리자 API를 가볍게 한 번 불러 보고 서버가 어떻게 답하는지로 상태를 안다. 서버가 요청마다 DB로 판단하는 것이
 * 진실이라(운영자가 등록을 초기화하면 이미 받은 토큰도 막힌다), 토큰의 표시를 읽어 짐작하지 않는다.
 */
export function useMfaState() {
  return useQuery({
    queryKey: mfaStateKey,
    queryFn: async ({ signal }): Promise<MfaState> => {
      try {
        await api.get('/api/admin/verifications', { query: { size: 1 }, signal });
        return 'ready';
      } catch (error) {
        if (error instanceof ApiError && error.code === 'MFA_SETUP_REQUIRED') return 'setup';
        if (error instanceof ApiError && error.code === 'MFA_REQUIRED') return 'verify';
        throw error;
      }
    },
    // 인증은 12시간 뒤 풀린다. 오래 열어 둔 화면이 모르고 있지 않도록 가끔 다시 확인한다.
    refetchInterval: 10 * 60_000,
    staleTime: 0,
  });
}

export interface MfaSetup {
  /** 인증 앱에 직접 입력할 비밀키(Base32). */
  secret: string;
  /** 인증 앱이 QR로 읽는 등록 주소. */
  otpauthUri: string;
}

/**
 * 등록을 시작한다(서버가 비밀키를 **새로** 만든다). 개발 모드(StrictMode)는 화면을 한 번 지웠다 다시 그리는데, 그때 요청이
 * 두 번 나가면 앱에 등록한 비밀키와 서버의 것이 어긋난다. 그래서 조회(query)로 두어 한 번만 요청하고, 잠깐(10초)은 캐시에
 * 남겨 다시 그려도 같은 값을 쓴다. 등록을 마치면 바로 버리고(`useSubmitMfaCode`), 다시 불러오지도 않는다.
 */
export function useMfaSetup(enabled: boolean) {
  return useQuery({
    queryKey: mfaSetupKey,
    // 서버의 비밀키를 바꾸는 요청이라 취소 신호를 연결하지 않는다(화면이 잠깐 지워졌다 다시 그려질 때 취소되면 다시 요청이 나간다).
    queryFn: () => api.post<MfaSetup>('/api/auth/mfa/setup'),
    enabled,
    retry: false,
    staleTime: Infinity,
    gcTime: 10_000,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * 인증 앱의 6자리 코드를 보내 등록을 마치거나(enable) 로그인 뒤 인증하고(verify), 받은 새 Access 토큰으로 바꿔 쓴다.
 * 인증 표시는 토큰에 담겨 오므로 토큰을 바꾸고 나서 상태를 다시 확인한다.
 */
export function useSubmitMfaCode(kind: 'enable' | 'verify') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => api.post<AuthResponse>(`/api/auth/mfa/${kind}`, { code }),
    onSuccess: (auth) => {
      api.session.set(auth);
      // 등록을 마쳤으니 비밀키는 더 이상 화면에 둘 이유가 없다.
      queryClient.removeQueries({ queryKey: mfaSetupKey });
      void queryClient.invalidateQueries({ queryKey: mfaStateKey });
    },
  });
}
