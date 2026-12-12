import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { reportReasonLabel } from '@/features/moderation/reportApi';
import { errorMessage } from '@/shared/api';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, LoadingScreen } from '@/shared/ui';
import { useReportList, type ReportStatus } from './api';
import { reportActionLabel, reportStatusLabel, reportStatusTabs } from './labels';
import '../verifications/admin.css';

const isStatus = (value: string | null): value is ReportStatus =>
  reportStatusTabs.includes(value as ReportStatus);

/** 신고 목록. 상태(대기·조치·기각)로 거르고 쪽을 넘긴다. 상태와 쪽은 주소에 담긴다. */
export function ReportListPage() {
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status: ReportStatus = isStatus(statusParam) ? statusParam : 'OPEN';
  // 주소의 쪽 번호는 1부터, 서버는 0부터.
  const pageNumber = Math.max(1, Number(params.get('page')) || 1);
  const { data, isPending, isError, error, refetch, isFetching } = useReportList(
    status,
    pageNumber - 1,
  );

  const go = (nextStatus: ReportStatus, nextPage = 1) =>
    setParams({
      ...(nextStatus === 'OPEN' ? {} : { status: nextStatus }),
      ...(nextPage > 1 ? { page: String(nextPage) } : {}),
    });

  return (
    <main className="ub-page">
      <title>신고 · 윱놀이</title>
      <h1>신고</h1>

      <nav aria-label="상태별 보기" className="adm-tabs">
        {reportStatusTabs.map((s) => (
          <button
            key={s}
            type="button"
            className="adm-tab"
            aria-current={s === status ? 'page' : undefined}
            onClick={() => go(s)}
          >
            {reportStatusLabel(s)}
          </button>
        ))}
      </nav>

      {isPending && <LoadingScreen />}
      {isError && (
        <div className="ub-stack">
          <p role="alert" className="ub-form-error">
            {errorMessage(error)}
          </p>
          <Button onClick={() => void refetch()}>다시 시도</Button>
        </div>
      )}
      {data && (
        <>
          <p className="adm-count" aria-live="polite">
            {reportStatusLabel(status)} {data.totalElements}건 · 오래된 신고부터
            {isFetching && ' · 갱신 중…'}
          </p>
          {data.items.length === 0 ? (
            <p className="adm-empty">
              {status === 'OPEN'
                ? '대기 중인 신고가 없어요.'
                : `${reportStatusLabel(status)}한 신고가 없어요.`}
            </p>
          ) : (
            <ul className="adm-list" aria-label={`${reportStatusLabel(status)} 신고 목록`}>
              {data.items.map((item) => (
                <li key={item.id}>
                  <Link to={paths.adminReport(item.id)} className="adm-row">
                    <span className="adm-row__main">
                      <strong>{item.target.nickname}</strong>
                      <span>{reportReasonLabel(item.reason)}</span>
                    </span>
                    <span className="adm-row__meta">
                      <span>신고자 {item.reporterNickname}</span>
                      <span>{formatDateTime(item.createdAt)}</span>
                      {item.action && (
                        <span className="adm-badge">{reportActionLabel(item.action)}</span>
                      )}
                      {item.target.accountStatus === 'SUSPENDED' && (
                        <span className="adm-badge adm-badge--rejected">정지 중</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {data.totalPages > 1 && (
            <nav aria-label="쪽 이동" className="adm-pager">
              <Button
                variant="secondary"
                disabled={pageNumber <= 1}
                onClick={() => go(status, pageNumber - 1)}
              >
                이전
              </Button>
              <span aria-live="polite">
                {pageNumber} / {data.totalPages}쪽
              </span>
              <Button
                variant="secondary"
                disabled={pageNumber >= data.totalPages}
                onClick={() => go(status, pageNumber + 1)}
              >
                다음
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}
