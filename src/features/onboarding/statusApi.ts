import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, type AccountStatus } from '@/shared/api';
import type { AcademicStatus } from './academicStatus';

/** 백엔드 RejectReason과 같다. */
export type RejectReason =
  | 'UNREADABLE'
  | 'SCHOOL_MISMATCH'
  | 'WRONG_DOCUMENT_TYPE'
  | 'ISSUE_DATE_EXPIRED'
  | 'SUSPECTED_FORGERY'
  | 'OTHER';

/** 최초 인증인지, 인증을 마친 회원의 학적 상태 변경인지. */
export type VerificationType = 'INITIAL' | 'STATUS_CHANGE';

/** 지금 확정된 학교와 학적 상태. 심사 중인 변경 신청의 값이 아니다. */
export interface CurrentSchool {
  universityId: number;
  universityName: string;
  academicStatus: AcademicStatus;
}

export interface VerificationRequestInfo {
  id: number;
  type: VerificationType;
  status: 'SUBMITTED' | 'APPROVED' | 'REJECTED';
  universityId: number;
  universityName: string;
  academicStatus: AcademicStatus;
  /** UTC ISO-8601. */
  submittedAt: string;
  reviewedAt: string | null;
  /** 반려일 때만. */
  rejectReason: RejectReason | null;
  rejectMemo: string | null;
}

export interface MyVerification {
  accountStatus: AccountStatus;
  /** 아직 인증을 마치지 않았거나 학교가 없는 계정은 null. */
  current: CurrentSchool | null;
  /** 가장 최근 신청. 한 번도 신청하지 않았으면 null. */
  request: VerificationRequestInfo | null;
}

export const verificationKey = ['verifications', 'me'] as const;

/** 심사 결과가 나왔는지 다시 확인하는 간격(심사 중 화면). 창으로 돌아오면 바로 다시 확인하기도 한다. */
const POLL_MS = 30_000;

/**
 * 내 학적 인증 현황. 서버의 계정 상태가 화면이 가진 로그인 상태와 다르면(심사가 끝났다면) 로그인 상태를 서버 기준으로
 * 맞춘다. 그러면 라우트 가드가 알맞은 화면으로 옮긴다(승인되면 로비로).
 *
 * 맞추는 것은 **방금 서버에서 받은 값**일 때만이다. 화면에 들어올 때마다 새로 받고(`refetchOnMount: 'always'`),
 * 받는 중(`isFetching`)에는 캐시에 남은 옛 값으로 로그인 상태를 되돌리지 않는다. 그러지 않으면 반려 뒤 다시 신청했을 때
 * 지난 반려 현황이 먼저 보여 심사 중이던 상태가 반려로 되돌아간다.
 * @param poll true면 심사 결과를 기다리는 중이라 주기적으로 다시 확인한다.
 */
export function useVerificationStatus({ poll = false }: { poll?: boolean } = {}) {
  const query = useQuery({
    queryKey: verificationKey,
    queryFn: ({ signal }) => api.get<MyVerification>('/api/verifications/me', { signal }),
    refetchInterval: poll ? POLL_MS : false,
    refetchOnMount: 'always',
  });
  const serverStatus = query.data?.accountStatus;
  const fresh = !query.isFetching;

  useEffect(() => {
    const auth = api.session.getAuth();
    if (fresh && serverStatus && auth && auth.accountStatus !== serverStatus) {
      api.session.set({ ...auth, accountStatus: serverStatus });
    }
  }, [fresh, serverStatus]);

  return query;
}
