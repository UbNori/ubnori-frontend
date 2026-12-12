import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { paths } from '@/app/paths';
import { END_REASONS } from '@/features/game/play/endReasons';
import { reportReasonLabel } from '@/features/moderation/reportApi';
import { errorMessage, isApiError } from '@/shared/api';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, LoadingScreen } from '@/shared/ui';
import { accountStatusLabel } from '../accountStatusLabel';
import { useReportDetail, type ReportDetail } from './api';
import { reportActionLabel, reportStatusLabel } from './labels';
import { ReportActions } from './ReportActions';
import '../verifications/admin.css';

const MODES: Record<string, string> = { QUICK: '빠른 대전', FRIENDLY: '친선전' };

function gameText({ mode, endReason, startedAt, endedAt }: NonNullable<ReportDetail['game']>) {
  const kind = [MODES[mode] ?? '알 수 없음', END_REASONS[endReason]].filter(Boolean).join(' · ');
  return `${kind} · ${formatDateTime(startedAt)} ~ ${formatDateTime(endedAt)}`;
}

/** 신고 한 건. 주소의 번호가 바뀌면 새로 만들어, 앞 신고에서 연 확인 창이 남지 않게 한다. */
export function ReportDetailPage() {
  const id = Number(useParams().id);
  return <Detail key={id} id={id} />;
}

function Detail({ id }: { id: number }) {
  const { data, isPending, isError, error, refetch } = useReportDetail(id);

  if (!Number.isInteger(id) || id <= 0) {
    return <NotFound />;
  }
  if (isPending) {
    return <LoadingScreen />;
  }
  if (isError && !data) {
    if (isApiError(error) && error.status === 404) {
      return <NotFound />;
    }
    return (
      <main className="ub-page ub-stack">
        <title>신고 · 윱놀이</title>
        <h1>신고</h1>
        <p role="alert" className="ub-form-error">
          {errorMessage(error)}
        </p>
        <Button onClick={() => void refetch()}>다시 시도</Button>
        <Link to={paths.adminReports}>목록으로</Link>
      </main>
    );
  }

  const handled =
    data.status === 'DISMISSED' ? '기각' : reportActionLabel(data.action ?? '알 수 없음');

  return (
    <main className="ub-page ub-page--narrow ub-stack">
      <title>{`신고 #${data.id} · 윱놀이`}</title>
      <p>
        <Link to={paths.adminReports}>← 목록으로</Link>
      </p>
      <h1>신고 #{data.id}</h1>
      <dl className="adm-summary">
        <Field name="상태">
          <span className="adm-badge">{reportStatusLabel(data.status)}</span>
        </Field>
        <Field name="사유">{reportReasonLabel(data.reason)}</Field>
        {data.memo && <Field name="설명">{data.memo}</Field>}
        <Field name="신고자">{data.reporterNickname}</Field>
        <Field name="신고한 때">{formatDateTime(data.createdAt)}</Field>
        <Field name="대상">{data.target.nickname}</Field>
        <Field name="학교">{data.targetSchool ?? '없음'}</Field>
        <Field name="계정 상태">
          {accountStatusLabel[data.target.accountStatus] ?? '알 수 없음'}
        </Field>
        <Field name="받은 신고">{data.targetReportCount}건</Field>
        <Field name="판">{data.game ? gameText(data.game) : '판 기록이 없어요'}</Field>
      </dl>
      {data.status !== 'OPEN' && (
        <div className="adm-result" role="note">
          <strong>
            {handled} · {data.handledByNickname ?? '알 수 없음'} · {formatDateTime(data.handledAt)}
          </strong>
        </div>
      )}
      <ReportActions detail={data} />
    </main>
  );
}

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function NotFound() {
  return (
    <main className="ub-page ub-stack">
      <title>신고를 찾을 수 없어요 · 윱놀이</title>
      <h1>신고를 찾을 수 없어요</h1>
      <Link to={paths.adminReports}>목록으로</Link>
    </main>
  );
}
