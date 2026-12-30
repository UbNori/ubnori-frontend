import { paths } from '@/app/paths';
import { useAuth } from '@/features/auth/authContext';
import { academicStatusOptions } from '@/features/onboarding/academicStatus';
import { rejectReasonText } from '@/features/onboarding/rejectReason';
import { type RejectReason, useVerificationStatus } from '@/features/onboarding/statusApi';
import { useSubmittedSchool } from '@/features/onboarding/useSubmittedSchool';
import { usePlayerRanking } from '@/features/ranking/rankingApi';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, ButtonLink, SkeletonText } from '@/shared/ui';
import './mypage.css';

interface MySchool {
  universityId: number;
  universityName: string;
  /** 표에 없는 값이면 null. */
  academicLabel: string | null;
}

/** 진행 중이거나 반려된 학적 상태 변경 신청. */
interface StatusChange {
  rejected: boolean;
  /** 신청한 상태. 표에 없는 값이면 null. */
  wantedLabel: string | null;
  submittedAt: string | null;
  rejectReason: RejectReason | null;
  rejectMemo: string | null;
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const statusLabelOf = (value: unknown): string | null =>
  academicStatusOptions.find((option) => option.value === value)?.label ?? null;

/**
 * 인증 현황 응답에서 내 학교를 읽는다. 지금 확정된 값(`current`)만 본다. 가장 최근 신청은 아직 심사 중이거나
 * 반려된 것일 수 있다. 확정된 학교가 없으면 null, 응답 모양이 이상하면 'invalid'.
 */
function currentSchool(data: unknown): MySchool | null | 'invalid' {
  const body = record(data);
  if (!body || !('current' in body)) {
    return 'invalid';
  }
  const current = record(body.current);
  if (
    !current ||
    typeof current.universityId !== 'number' ||
    typeof current.universityName !== 'string'
  ) {
    return null;
  }
  return {
    universityId: current.universityId,
    universityName: current.universityName,
    academicLabel: statusLabelOf(current.academicStatus),
  };
}

/** 알려야 할 변경 신청을 읽는다. 승인된 변경은 `current`에 이미 반영돼 있어 알리지 않는다. */
function statusChange(data: unknown): StatusChange | null {
  const request = record(record(data)?.request);
  if (
    !request ||
    request.type !== 'STATUS_CHANGE' ||
    (request.status !== 'SUBMITTED' && request.status !== 'REJECTED')
  ) {
    return null;
  }
  const reason = text(request.rejectReason);
  return {
    rejected: request.status === 'REJECTED',
    wantedLabel: statusLabelOf(request.academicStatus),
    submittedAt: text(request.submittedAt),
    rejectReason: reason && reason in rejectReasonText ? (reason as RejectReason) : null,
    rejectMemo: text(request.rejectMemo),
  };
}

function ChangeNotice({ change, from }: { change: StatusChange; from: string | null }) {
  if (change.rejected) {
    return (
      <div className="ub-me__change">
        <p className="ub-me__line">
          <strong>학적 상태 변경이 반려됐어요</strong>
        </p>
        {change.rejectReason && (
          <p className="ub-me__line">{rejectReasonText[change.rejectReason]}</p>
        )}
        {change.rejectMemo && <p className="ub-me__line">설명: {change.rejectMemo}</p>}
        <ButtonLink variant="secondary" to={paths.academicStatus}>
          다시 신청
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="ub-me__change">
      <p className="ub-me__line">
        <strong>학적 상태 변경 심사 중</strong>
      </p>
      {from && change.wantedLabel && (
        <p className="ub-me__line">
          {from} → {change.wantedLabel}
        </p>
      )}
      {change.submittedAt && (
        <p className="ub-me__line ub-me__muted">신청한 때 {formatDateTime(change.submittedAt)}</p>
      )}
    </div>
  );
}

function Failed({ retryLabel, onRetry }: { retryLabel: string; onRetry: () => void }) {
  return (
    <p role="alert" className="ub-me__line">
      불러오지 못했어요{' '}
      <Button variant="secondary" aria-label={retryLabel} onClick={onRetry}>
        다시 시도
      </Button>
    </p>
  );
}

const loading = (
  <p className="ub-me__line">
    <SkeletonText />
  </p>
);

/** 마이페이지의 내 정보: 닉네임·학교·학적 상태와 변경 신청 현황, 순위·MMR. 학교와 순위는 따로 불러오고 따로 실패한다. */
export function MyProfile() {
  const nickname = useAuth().auth?.nickname ?? '';
  const verification = useVerificationStatus();
  const players = usePlayerRanking('all', 0, { fresh: true });

  const read = verification.data === undefined ? undefined : currentSchool(verification.data);
  const school = read && read !== 'invalid' ? read : null;
  const change = school ? statusChange(verification.data) : null;
  const look = useSubmittedSchool(school);
  const me = players.data?.me ?? null;

  let schoolLine = null;
  if (school) {
    schoolLine = (
      <p className="ub-me__line">
        {[school.universityName, school.academicLabel].filter(Boolean).join(' · ')}
      </p>
    );
  } else if (read === 'invalid' || (read === undefined && verification.isError)) {
    schoolLine = (
      <Failed retryLabel="내 학교 다시 시도" onRetry={() => void verification.refetch()} />
    );
  } else if (read === undefined) {
    schoolLine = loading;
  }

  let rankLine = loading;
  if (players.data !== undefined) {
    rankLine = (
      <p className="ub-me__line">
        {me && me.rank !== null
          ? `내 순위 ${me.rank}위 · MMR ${me.mmr} · 반영 ${me.games}판`
          : '아직 순위가 없어요'}
      </p>
    );
  } else if (players.isError) {
    rankLine = <Failed retryLabel="내 순위 다시 시도" onRetry={() => void players.refetch()} />;
  }

  return (
    <section className="ub-me__panel" aria-label="내 정보">
      <p className="ub-me__who">
        {look && <SchoolBadge school={look} />}
        <strong>{nickname}</strong>
      </p>
      {schoolLine}
      {rankLine}
      {change && <ChangeNotice change={change} from={school?.academicLabel ?? null} />}
      {school && !change && (
        <ButtonLink variant="secondary" to={paths.academicStatus}>
          학적 상태 바꾸기
        </ButtonLink>
      )}
    </section>
  );
}
