import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EndReason, GameMode } from '@/features/game/protocol';
import type { ReportReason } from '@/features/moderation/reportApi';
import { api, type AccountStatus } from '@/shared/api';
import { keepWhenOnlyLastPartChanged } from '@/shared/api/queryClient';
import type { Paged } from '../verifications/api';

export type ReportStatus = 'OPEN' | 'RESOLVED' | 'DISMISSED';
export type ReportAction = 'SUSPEND' | 'RESET_NICKNAME';
/** 관리자가 고르는 조치. */
export type ResolveAction = ReportAction | 'DISMISS';

export interface ReportedUser {
  userId: number;
  nickname: string;
  accountStatus: AccountStatus;
}

export interface ReportSummary {
  id: number;
  reason: ReportReason;
  status: ReportStatus;
  action: ReportAction | null;
  reporterNickname: string;
  target: ReportedUser;
  /** UTC ISO-8601. */
  createdAt: string;
}

export interface ReportDetail extends ReportSummary {
  memo: string | null;
  targetSchool: string | null;
  /** 대상이 지금까지 받은 신고 수(이 신고와 기각한 것 포함). */
  targetReportCount: number;
  game: {
    gameId: string;
    mode: GameMode;
    endReason: EndReason;
    startedAt: string;
    endedAt: string;
  } | null;
  handledByNickname: string | null;
  handledAt: string | null;
}

export const reportsKey = ['admin', 'reports'] as const;
export const reportListKey = (status: ReportStatus, page: number) =>
  [...reportsKey, 'list', status, page] as const;
export const reportDetailKey = (id: number) => [...reportsKey, 'detail', id] as const;

/** 상태별 신고 목록(오래된 신고부터). 쪽을 넘길 때만 앞 목록을 남기고, 상태를 바꾸면 남기지 않는다. */
export function useReportList(status: ReportStatus, page: number) {
  const queryKey = reportListKey(status, page);
  return useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      api.get<Paged<ReportSummary>>('/api/admin/reports', {
        query: { status, page, size: 20 },
        signal,
      }),
    placeholderData: keepWhenOnlyLastPartChanged(queryKey),
    // 다른 관리자도 처리하므로 열 때마다 새로 받는다.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function useReportDetail(id: number) {
  return useQuery({
    queryKey: reportDetailKey(id),
    queryFn: ({ signal }) => api.get<ReportDetail>(`/api/admin/reports/${id}`, { signal }),
    // 주소의 번호가 숫자가 아니면 서버에 묻지 않는다.
    enabled: Number.isInteger(id) && id > 0,
    staleTime: 0,
  });
}

export function useResolveReport(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: ResolveAction) =>
      api.post<ReportDetail>(`/api/admin/reports/${id}/resolve`, { action }),
    onSuccess: (detail) => {
      queryClient.setQueryData(reportDetailKey(id), detail);
      void queryClient.invalidateQueries({ queryKey: [...reportsKey, 'list'] });
    },
  });
}

export function useUnsuspend(userId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<ReportedUser>(`/api/admin/users/${userId}/unsuspend`),
    // 계정 상태는 상세와 목록에 모두 보인다.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: reportsKey }),
  });
}
