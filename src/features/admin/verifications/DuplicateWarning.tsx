import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { formatDateTime } from '@/shared/format/dateTime';
import type { DuplicateOf } from './api';
import { statusLabel } from './labels';

/**
 * 같은 파일(내용이 똑같은 파일)이 올라온 다른 신청 목록. 경고일 뿐 심사를 막지 않는다.
 * **다른 회원이 같은 파일을 쓴 경우**는 대리 인증일 수 있어 더 눈에 띄게 보여 준다.
 */
export function DuplicateWarning({ duplicates }: { duplicates: DuplicateOf[] }) {
  if (duplicates.length === 0) {
    return null;
  }
  const others = duplicates.filter((d) => !d.sameApplicant);
  return (
    <div className={`adm-dup ${others.length > 0 ? 'adm-dup--danger' : ''}`} role="note">
      <strong>
        {others.length > 0
          ? `다른 회원 ${others.length}명이 같은 파일을 올린 적이 있어요`
          : '이 회원이 같은 파일을 다시 올렸어요'}
      </strong>
      <p>
        {others.length > 0
          ? '다른 사람의 증명서를 빌려 쓴 것일 수 있어요. 신청 내용을 꼼꼼히 확인해 주세요.'
          : '반려된 뒤 같은 파일을 다시 올린 경우일 수 있어요.'}{' '}
        경고일 뿐이라 승인·반려는 그대로 할 수 있어요.
      </p>
      <ul>
        {duplicates.map((d) => (
          <li key={`${d.requestId}-${d.documentId}`}>
            <Link to={paths.adminVerification(d.requestId)}>
              {d.sameApplicant ? '같은 회원' : '다른 회원'} {d.applicantNickname} · 신청 #
              {d.requestId}
            </Link>{' '}
            ({statusLabel[d.status]}, {formatDateTime(d.submittedAt)})
          </li>
        ))}
      </ul>
    </div>
  );
}
