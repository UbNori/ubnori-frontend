import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { paths } from '@/app/paths';
import { rejectReasonText } from '@/features/onboarding/rejectReason';
import { academicStatusOptions } from '@/features/onboarding/academicStatus';
import { ApiError, errorMessage } from '@/shared/api';
import { formatDateTime } from '@/shared/format/dateTime';
import { Button, LoadingScreen } from '@/shared/ui';
import { accountStatusLabel } from '../accountStatusLabel';
import { detailKey, useVerificationDetail } from './api';
import { DocumentViewer } from './DocumentViewer';
import { DuplicateWarning } from './DuplicateWarning';
import { rejectReasonLabel, statusLabel, typeLabel } from './labels';
import { ReviewActions } from './ReviewActions';
import './admin.css';

/** 신청 한 건의 심사 화면: 신청 정보와 증명서를 나란히 보고, 중복 경고를 확인한 뒤 승인·반려한다. */
export function VerificationDetailPage() {
  const id = Number(useParams().id);
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useVerificationDetail(id);
  const [selected, setSelected] = useState(0);

  if (!Number.isInteger(id) || id <= 0) {
    return <NotFound />;
  }
  if (isPending) {
    return <LoadingScreen />;
  }
  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return <NotFound />;
    }
    return (
      <main className="ub-page ub-stack">
        <title>인증 신청 · 윱놀이</title>
        <h1>인증 신청</h1>
        <p role="alert" className="ub-form-error">
          {errorMessage(error)}
        </p>
        <Button onClick={() => void refetch()}>다시 시도</Button>
        <Link to={paths.adminVerifications}>목록으로</Link>
      </main>
    );
  }

  const status = academicStatusOptions.find((o) => o.value === data.academicStatus)?.label;
  const doc = data.documents[Math.min(selected, data.documents.length - 1)];
  const pending = data.status === 'SUBMITTED';
  const change = data.type === 'STATUS_CHANGE';
  // 처리가 끝난 신청의 '지금 상태'는 이미 바뀐 값이라, 바뀌는 모습은 대기 중일 때만 보여 준다.
  const from =
    change && pending
      ? academicStatusOptions.find((o) => o.value === data.applicant.academicStatus)?.label
      : undefined;
  // 최초 인증은 심사 중인 계정, 변경은 이용 중인 계정의 신청만 처리할 수 있다.
  const reviewable = data.applicant.accountStatus === (change ? 'ACTIVE' : 'UNDER_REVIEW');

  return (
    <main className="ub-page">
      <title>{`인증 신청 #${data.id} · 윱놀이`}</title>
      <p>
        <Link to={paths.adminVerifications}>← 목록으로</Link>
      </p>
      <h1>인증 신청 #{data.id}</h1>
      <div className="adm-review">
        <section className="ub-stack" aria-label="신청 정보">
          <dl className="adm-summary">
            <div>
              <dt>상태</dt>
              <dd>
                <span className={`adm-badge adm-badge--${data.status.toLowerCase()}`}>
                  {statusLabel[data.status]}
                </span>
              </dd>
            </div>
            <div>
              <dt>신청 종류</dt>
              <dd>{typeLabel[data.type]}</dd>
            </div>
            <div>
              <dt>신청자</dt>
              <dd>{data.applicant.nickname}</dd>
            </div>
            <div>
              <dt>이메일</dt>
              <dd>{data.applicant.email}</dd>
            </div>
            <div>
              <dt>계정 상태</dt>
              <dd>{accountStatusLabel[data.applicant.accountStatus]}</dd>
            </div>
            <div>
              <dt>학교</dt>
              <dd>{data.university.name}</dd>
            </div>
            <div>
              <dt>학적 상태</dt>
              <dd>{from ? `${from} → ${status}` : status}</dd>
            </div>
            <div>
              <dt>신청한 때</dt>
              <dd>{formatDateTime(data.submittedAt)}</dd>
            </div>
          </dl>

          {pending && !reviewable && (
            <p role="note" className="adm-dup adm-dup--danger">
              신청자의 계정이 {accountStatusLabel[change ? 'ACTIVE' : 'UNDER_REVIEW']} 상태가
              아니에요(예: 정지). 이 신청은 승인·반려할 수 없을 수 있어요.
            </p>
          )}

          {pending ? (
            <ReviewActions detail={data} />
          ) : (
            <div className="adm-result" role="note">
              <strong>
                {statusLabel[data.status]} · {data.reviewedBy ?? '알 수 없음'} ·{' '}
                {formatDateTime(data.reviewedAt)}
              </strong>
              {data.rejectReason && (
                <>
                  <p>
                    반려 사유: {rejectReasonLabel(data.rejectReason)} —{' '}
                    {rejectReasonText[data.rejectReason]}
                  </p>
                  {data.rejectMemo && <p className="adm-memo">설명: {data.rejectMemo}</p>}
                </>
              )}
            </div>
          )}

          <h2>증명서 {data.documents.length}개</h2>
          <ul className="adm-docs" aria-label="증명서 목록">
            {data.documents.map((d, index) => {
              const others = d.duplicates.filter((x) => !x.sameApplicant).length;
              return (
                <li key={d.id}>
                  <button
                    type="button"
                    className="adm-doc"
                    aria-pressed={index === selected}
                    onClick={() => setSelected(index)}
                  >
                    <span>
                      증명서 {index + 1} · {d.contentType === 'application/pdf' ? 'PDF' : '이미지'}
                      {d.purged && ' · 파기됨'}
                    </span>
                    {d.duplicates.length > 0 && (
                      <span
                        className={`adm-badge ${others > 0 ? 'adm-badge--rejected' : 'adm-badge--submitted'}`}
                      >
                        중복 {d.duplicates.length}건{others > 0 && ' (다른 회원)'}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {doc && <DuplicateWarning duplicates={doc.duplicates} />}
        </section>

        <section aria-label="증명서 보기">
          {doc ? (
            <DocumentViewer
              key={doc.id}
              requestId={data.id}
              document={doc}
              onPurged={() => void queryClient.invalidateQueries({ queryKey: detailKey(data.id) })}
            />
          ) : (
            <p className="adm-empty">올라온 증명서가 없어요.</p>
          )}
        </section>
      </div>
    </main>
  );
}

function NotFound() {
  return (
    <main className="ub-page ub-stack">
      <title>신청을 찾을 수 없어요 · 윱놀이</title>
      <h1>신청을 찾을 수 없어요</h1>
      <Link to={paths.adminVerifications}>목록으로</Link>
    </main>
  );
}
