import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AccountStatus } from '@/shared/api';
import { api } from '@/shared/api';
import type { AcademicStatus } from '@/features/onboarding/academicStatus';
import type { VerificationType, RejectReason } from '@/features/onboarding/statusApi';

export type ReviewStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export interface VerificationSummary {
  id: number;
  type: VerificationType;
  status: ReviewStatus;
  academicStatus: AcademicStatus;
  universityId: number;
  universityName: string;
  applicantId: number;
  applicantNickname: string;
  /** UTC ISO-8601. */
  submittedAt: string;
}

export interface Paged<T> {
  items: T[];
  /** 0부터. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

/** 같은 파일(해시)이 올라온 다른 신청. `sameApplicant`가 false면 다른 회원이 같은 파일을 쓴 것이라 더 주의해서 본다. */
export interface DuplicateOf {
  requestId: number;
  documentId: number;
  applicantId: number;
  applicantNickname: string;
  status: ReviewStatus;
  submittedAt: string;
  sameApplicant: boolean;
}

export interface VerificationDocument {
  id: number;
  contentType: string;
  uploadedAt: string;
  /** 보관 기간이 지나 파기했다. */
  purged: boolean;
  duplicates: DuplicateOf[];
}

export interface VerificationDetail {
  id: number;
  type: VerificationType;
  status: ReviewStatus;
  academicStatus: AcademicStatus;
  university: { id: number; name: string };
  applicant: {
    id: number;
    nickname: string;
    email: string;
    accountStatus: AccountStatus;
    /** 지금 확정된 학적 상태. 인증 전이면 null. */
    academicStatus: AcademicStatus | null;
  };
  submittedAt: string;
  reviewedAt: string | null;
  /** 심사한 관리자 닉네임. */
  reviewedBy: string | null;
  rejectReason: RejectReason | null;
  rejectMemo: string | null;
  documents: VerificationDocument[];
}

export interface DocumentView {
  /** 5분간 유효한 열람 링크. */
  url: string;
  contentType: string;
  expiresAt: string;
}

const root = ['admin', 'verifications'] as const;
export const listKey = (status: ReviewStatus, page: number) =>
  [...root, 'list', status, page] as const;
export const detailKey = (id: number) => [...root, 'detail', id] as const;

/** 상태별 신청 목록(오래된 신청부터). 쪽을 넘길 때 이전 목록을 남겨 깜빡이지 않게 한다. */
export function useVerificationList(status: ReviewStatus, page: number) {
  return useQuery({
    queryKey: listKey(status, page),
    queryFn: ({ signal }) =>
      api.get<Paged<VerificationSummary>>('/api/admin/verifications', {
        query: { status, page, size: 20 },
        signal,
      }),
    placeholderData: keepPreviousData,
    // 심사 대기 목록은 다른 관리자도 처리하므로 열 때마다 새로 받는다.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useVerificationDetail(id: number) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: ({ signal }) =>
      api.get<VerificationDetail>(`/api/admin/verifications/${id}`, { signal }),
    // 주소의 번호가 숫자가 아니면 서버에 묻지 않는다(화면이 찾을 수 없다고 안내한다).
    enabled: Number.isInteger(id) && id > 0,
    staleTime: 0,
  });
}

/**
 * 증명서 열람 링크를 받는다. **받을 때마다 열람 기록(관리자, IP, 시각)이 서버에 남으므로** 화면을 열 때 미리 받아 두지
 * 않고, 심사자가 누를 때만 요청한다.
 */
export function requestDocumentView(requestId: number, documentId: number) {
  return api.get<DocumentView>(`/api/admin/verifications/${requestId}/documents/${documentId}`);
}

/** 승인·반려가 끝나면 서버가 처리된 신청 상세를 준다. 그 값을 바로 화면에 반영하고 목록은 다시 받게 한다. */
function useReviewMutation<V>(id: number, call: (variables: V) => Promise<VerificationDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: call,
    onSuccess: (detail) => {
      queryClient.setQueryData(detailKey(id), detail);
      void queryClient.invalidateQueries({ queryKey: [...root, 'list'] });
    },
  });
}

export function useApprove(id: number) {
  return useReviewMutation<void>(id, () =>
    api.post<VerificationDetail>(`/api/admin/verifications/${id}/approve`),
  );
}

export function useReject(id: number) {
  return useReviewMutation<{ reason: RejectReason; memo: string }>(id, (body) =>
    api.post<VerificationDetail>(`/api/admin/verifications/${id}/reject`, body),
  );
}
