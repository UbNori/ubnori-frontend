import { useState } from 'react';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, Modal, TextArea, useToast } from '@/shared/ui';
import type { RejectReason } from '@/features/onboarding/statusApi';
import { academicStatusOptions } from '@/features/onboarding/academicStatus';
import { detailKey, useApprove, useReject, type VerificationDetail } from './api';
import { MEMO_MAX, rejectReasonOptions } from './labels';
import { useQueryClient } from '@tanstack/react-query';

/** 승인·반려 단추와 확인 대화상자. 이미 다른 관리자가 처리했으면(409) 최신 상태를 받아 보여 준다. */
export function ReviewActions({ detail }: { detail: VerificationDetail }) {
  const [open, setOpen] = useState<'approve' | 'reject' | null>(null);
  return (
    <div className="adm-actions">
      <Button onClick={() => setOpen('approve')}>승인</Button>
      <Button variant="danger" onClick={() => setOpen('reject')}>
        반려
      </Button>
      <ApproveDialog detail={detail} open={open === 'approve'} onClose={() => setOpen(null)} />
      <RejectDialog detail={detail} open={open === 'reject'} onClose={() => setOpen(null)} />
    </div>
  );
}

/** 처리 중 다른 관리자가 먼저 처리했거나 신청자 상태가 바뀐 경우: 대화상자를 닫고 최신 상세로 바꾼다. */
function useRefreshOnConflict(id: number, onClose: () => void) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return (error: unknown): boolean => {
    if (
      error instanceof ApiError &&
      (error.code === 'VERIFICATION_ALREADY_REVIEWED' ||
        error.code === 'APPLICANT_NOT_UNDER_REVIEW')
    ) {
      toast.show(error.message, 'error');
      onClose();
      void queryClient.invalidateQueries({ queryKey: detailKey(id) });
      return true;
    }
    return false;
  };
}

function ApproveDialog({
  detail,
  open,
  onClose,
}: {
  detail: VerificationDetail;
  open: boolean;
  onClose: () => void;
}) {
  const approve = useApprove(detail.id);
  const toast = useToast();
  const handleConflict = useRefreshOnConflict(detail.id, onClose);
  const [error, setError] = useState<string | null>(null);
  const status = academicStatusOptions.find((o) => o.value === detail.academicStatus)?.label;
  const from = academicStatusOptions.find(
    (o) => o.value === detail.applicant.academicStatus,
  )?.label;
  const hasOtherApplicantDuplicate = detail.documents.some((d) =>
    d.duplicates.some((x) => !x.sameApplicant),
  );

  return (
    <Modal
      open={open}
      title="승인할까요?"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={approve.isPending}>
            취소
          </Button>
          <Button
            loading={approve.isPending}
            onClick={() =>
              approve.mutate(undefined, {
                onSuccess: () => {
                  toast.show('승인했어요.', 'success');
                  onClose();
                },
                onError: (e) => {
                  if (!handleConflict(e)) setError(errorMessage(e));
                },
              })
            }
          >
            승인하기
          </Button>
        </>
      }
    >
      {detail.type === 'STATUS_CHANGE' ? (
        <p>
          <strong>{detail.applicant.nickname}</strong>님의 학적 상태를 {from}에서 {status}으로
          바꿔요. 학교와 계정 상태는 그대로예요.
        </p>
      ) : (
        <p>
          <strong>{detail.applicant.nickname}</strong>님을 <strong>{detail.university.name}</strong>{' '}
          {status} 회원으로 승인해요. 승인하면 바로 게임을 이용할 수 있고, 학교와 학적 상태가
          확정돼요.
        </p>
      )}
      {hasOtherApplicantDuplicate && (
        <p role="note" className="adm-dup adm-dup--danger">
          다른 회원이 같은 파일을 올린 기록이 있어요. 확인하셨나요?
        </p>
      )}
      {error && (
        <p role="alert" className="ub-form-error">
          {error}
        </p>
      )}
    </Modal>
  );
}

function RejectDialog({
  detail,
  open,
  onClose,
}: {
  detail: VerificationDetail;
  open: boolean;
  onClose: () => void;
}) {
  const reject = useReject(detail.id);
  const toast = useToast();
  const handleConflict = useRefreshOnConflict(detail.id, onClose);
  const [reason, setReason] = useState<RejectReason | null>(null);
  const [memo, setMemo] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function submit() {
    setFormError(null);
    const noReason = reason === null;
    const memoMissing = reason === 'OTHER' && memo.trim() === '';
    setReasonError(noReason ? '반려 사유를 골라 주세요.' : null);
    setMemoError(memoMissing ? '기타일 때는 설명을 적어 주세요.' : null);
    if (noReason || memoMissing) return;
    reject.mutate(
      { reason, memo: memo.trim() },
      {
        onSuccess: () => {
          toast.show('반려했어요.', 'success');
          onClose();
        },
        onError: (e) => {
          if (handleConflict(e)) return;
          if (e instanceof ApiError && e.fieldErrors().memo) {
            setMemoError(e.fieldErrors().memo ?? null);
            return;
          }
          setFormError(errorMessage(e));
        },
      },
    );
  }

  return (
    <Modal
      open={open}
      title="반려할까요?"
      onClose={onClose}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={reject.isPending}>
            취소
          </Button>
          <Button variant="danger" loading={reject.isPending} onClick={submit}>
            반려하기
          </Button>
        </>
      }
    >
      <fieldset className="adm-reasons" aria-describedby={reasonError ? 'reason-error' : undefined}>
        <legend>반려 사유</legend>
        {rejectReasonOptions.map((o) => (
          <label key={o.value} className="adm-reason">
            <input
              type="radio"
              name="rejectReason"
              value={o.value}
              checked={reason === o.value}
              onChange={() => {
                setReason(o.value);
                setReasonError(null);
              }}
            />
            {o.label}
            {o.hint && (
              <>
                {' '}
                <span className="adm-hint">({o.hint})</span>
              </>
            )}
          </label>
        ))}
        {reasonError && (
          <p id="reason-error" role="alert" className="ub-field__error">
            {reasonError}
          </p>
        )}
      </fieldset>
      <TextArea
        label="설명 (회원에게 보여요)"
        hint={
          reason === 'OTHER'
            ? `필수예요. ${memo.length}/${MEMO_MAX}자`
            : `선택이에요. ${memo.length}/${MEMO_MAX}자`
        }
        maxLength={MEMO_MAX}
        value={memo}
        onChange={(e) => {
          setMemo(e.target.value);
          setMemoError(null);
        }}
        error={memoError ?? undefined}
      />
      <p className="adm-hint">설명에는 개인정보를 적지 마세요. 회원 화면에 그대로 보여요.</p>
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
    </Modal>
  );
}
