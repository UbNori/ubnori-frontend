import { Link, useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { academicStatusOptions } from '@/features/onboarding/academicStatus';
import { errorMessage } from '@/shared/api';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, LoadingScreen } from '@/shared/ui';
import { useVerificationList, type ReviewStatus } from './api';
import { statusLabel, statusTabs, typeLabel } from './labels';
import './admin.css';

const isStatus = (value: string | null): value is ReviewStatus =>
  statusTabs.includes(value as ReviewStatus);

/** 인증 심사 목록. 상태(대기·승인·반려)로 거르고 쪽을 넘긴다. 상태와 쪽은 주소에 담겨 새로고침·뒤로 가기에서도 유지된다. */
export function VerificationListPage() {
  const [params, setParams] = useSearchParams();
  const statusParam = params.get('status');
  const status: ReviewStatus = isStatus(statusParam) ? statusParam : 'SUBMITTED';
  // 주소의 쪽 번호는 1부터(사람이 읽는 번호), 서버는 0부터.
  const pageNumber = Math.max(1, Number(params.get('page')) || 1);
  const { data, isPending, isError, error, refetch, isFetching } = useVerificationList(
    status,
    pageNumber - 1,
  );

  const go = (next: { status?: ReviewStatus; page?: number }) => {
    const nextStatus = next.status ?? status;
    const nextPage = next.page ?? 1;
    setParams(
      {
        ...(nextStatus === 'SUBMITTED' ? {} : { status: nextStatus }),
        ...(nextPage > 1 ? { page: String(nextPage) } : {}),
      },
      { replace: false },
    );
  };

  return (
    <main className="ub-page">
      <title>인증 심사 · 윱놀이</title>
      <h1>인증 심사</h1>

      <nav aria-label="상태별 보기" className="adm-tabs">
        {statusTabs.map((s) => (
          <button
            key={s}
            type="button"
            className="adm-tab"
            aria-current={s === status ? 'page' : undefined}
            onClick={() => go({ status: s })}
          >
            {statusLabel[s]}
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
            {statusLabel[status]} {data.totalElements}건 · 오래된 신청부터
            {isFetching && ' · 갱신 중…'}
          </p>
          {data.items.length === 0 ? (
            <p className="adm-empty">
              {status === 'SUBMITTED'
                ? '심사 대기 중인 신청이 없어요.'
                : `${statusLabel[status]}한 신청이 없어요.`}
            </p>
          ) : (
            <ul className="adm-list" aria-label={`${statusLabel[status]} 신청 목록`}>
              {data.items.map((item) => (
                <li key={item.id}>
                  <Link to={paths.adminVerification(item.id)} className="adm-row">
                    <span className="adm-row__main">
                      <strong>{item.applicantNickname}</strong>
                      <span>{item.universityName}</span>
                    </span>
                    <span className="adm-row__meta">
                      <span>{typeLabel[item.type]}</span>
                      <span>
                        {academicStatusOptions.find((o) => o.value === item.academicStatus)?.label}
                      </span>
                      <span>{formatDateTime(item.submittedAt)}</span>
                      <span className={`adm-badge adm-badge--${item.status.toLowerCase()}`}>
                        {statusLabel[item.status]}
                      </span>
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
                onClick={() => go({ page: pageNumber - 1 })}
              >
                이전
              </Button>
              <span aria-live="polite">
                {pageNumber} / {data.totalPages}쪽
              </span>
              <Button
                variant="secondary"
                disabled={pageNumber >= data.totalPages}
                onClick={() => go({ page: pageNumber + 1 })}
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
