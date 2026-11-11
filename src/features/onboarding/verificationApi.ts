import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type AccountStatus } from '@/shared/api';
import type { AcademicStatus } from './academicStatus';
import { verificationKey } from './statusApi';

export interface UploadUrl {
  uploadUrl: string;
  /** 올린 파일의 저장 키. 신청할 때 서버에 알려 준다. */
  key: string;
  expiresAt: string;
  headers: Record<string, string>;
}

/** 업로드 URL을 받는다(5분간 유효, 종류·크기에 묶여 있다). */
export function requestUploadUrl(contentType: string, sizeBytes: number, signal?: AbortSignal) {
  return api.post<UploadUrl>(
    '/api/verifications/upload-url',
    { contentType, sizeBytes },
    { signal },
  );
}

export interface VerificationStatus {
  accountStatus: AccountStatus;
}

export interface ApplyRequest {
  universityId: number;
  academicStatus: AcademicStatus;
  documentKeys: string[];
}

/**
 * 학적 인증을 신청한다. 성공하면 계정이 심사 중(UNDER_REVIEW)이 되므로, 화면의 로그인 상태도 같이 바꿔
 * 라우트 가드와 학적 인증 화면이 심사 중 상태로 넘어가게 한다.
 */
export function useApplyVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: ApplyRequest) =>
      api.post<VerificationStatus>('/api/verifications', request),
    onSuccess: ({ accountStatus }) => {
      const auth = api.session.getAuth();
      if (auth) {
        api.session.set({ ...auth, accountStatus });
      }
      // 반려 뒤 다시 신청한 경우 지난 현황(반려 사유)이 남아 있지 않도록 새로 받게 한다.
      void queryClient.invalidateQueries({ queryKey: verificationKey });
    },
  });
}
