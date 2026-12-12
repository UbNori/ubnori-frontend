import { useAuth } from '@/features/auth/authContext';
import { academicStatusOptions } from '@/features/onboarding/academicStatus';
import { useVerificationStatus } from '@/features/onboarding/statusApi';
import { useSubmittedSchool } from '@/features/onboarding/useSubmittedSchool';
import { usePlayerRanking } from '@/features/ranking/rankingApi';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { Button } from '@/shared/ui';
import './mypage.css';

interface ApprovedSchool {
  universityId: number;
  universityName: string;
  /** 표에 없는 값이면 null. */
  academicLabel: string | null;
}

/**
 * 인증 현황 응답에서 보여 줄 학교를 읽는다. 승인된 신청만 내 학교다(심사 중·반려 신청의 학교는 아직 내 것이 아니다).
 * 신청이 없거나 승인 전이면 null, 응답 모양이 이상하면 'invalid'.
 */
function approvedSchool(data: unknown): ApprovedSchool | null | 'invalid' {
  if (typeof data !== 'object' || data === null || !('request' in data)) {
    return 'invalid';
  }
  const request = data.request;
  if (typeof request !== 'object' || request === null) {
    return null;
  }
  const raw = request as Record<string, unknown>;
  if (
    raw.status !== 'APPROVED' ||
    typeof raw.universityId !== 'number' ||
    typeof raw.universityName !== 'string'
  ) {
    return null;
  }
  return {
    universityId: raw.universityId,
    universityName: raw.universityName,
    academicLabel:
      academicStatusOptions.find((option) => option.value === raw.academicStatus)?.label ?? null,
  };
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

const loading = <p className="ub-me__line ub-me__muted">불러오는 중이에요</p>;

/** 마이페이지의 내 정보: 닉네임·학교·학적 상태, 순위·MMR. 학교와 순위는 따로 불러오고 따로 실패한다. */
export function MyProfile() {
  const nickname = useAuth().auth?.nickname ?? '';
  const verification = useVerificationStatus();
  const players = usePlayerRanking('all', 0, { fresh: true });

  const read = verification.data === undefined ? undefined : approvedSchool(verification.data);
  const school = read && read !== 'invalid' ? read : null;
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
    </section>
  );
}
