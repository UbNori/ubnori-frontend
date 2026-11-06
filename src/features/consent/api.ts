import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/shared/api';

/** 동의를 받는 문서. 백엔드 ConsentType과 같다. 셋 모두 필수다. */
export type ConsentType = 'TERMS_OF_SERVICE' | 'PRIVACY_POLICY' | 'DOCUMENT_COLLECTION';

export interface ConsentItem {
  type: ConsentType;
  /** 서버가 정한 현재 문서 버전. 동의할 때 그대로 돌려보낸다. */
  version: string;
  agreed: boolean;
  /** 동의한 시각(UTC). 미동의면 null. */
  agreedAt: string | null;
}

export interface ConsentStatus {
  allAgreed: boolean;
  items: ConsentItem[];
}

export const consentKey = ['consents', 'me'] as const;

/** 내 동의 현황. 로그인한 회원만 부를 수 있다. */
export function useConsents(enabled = true) {
  return useQuery({
    queryKey: consentKey,
    queryFn: ({ signal }) => api.get<ConsentStatus>('/api/consents/me', { signal }),
    enabled,
  });
}

/**
 * 화면에 보여 준 버전 그대로 필수 문서 전체에 동의한다. 서버가 항목이 최신이 아니라고 거절하면(INVALID_CONSENT)
 * 호출한 쪽이 현황을 다시 불러온다.
 */
export function useAgreeConsents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: ConsentItem[]) =>
      api.post<ConsentStatus>('/api/consents', {
        items: items.map(({ type, version }) => ({ type, version })),
      }),
    onSuccess: (status) => queryClient.setQueryData(consentKey, status),
  });
}
