import { useMutation } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { ApiError, errorMessage, isApiError } from '@/shared/api';
import { Button, Modal, TextArea, useToast } from '@/shared/ui';
import { createReport, REPORT_MEMO_MAX, reportReasons, type ReportReason } from './reportApi';
import './report.css';

interface ReportDialogProps {
  gameId: string;
  /** 창 제목에 쓰는 상대 이름. */
  opponent: string;
  onClose: () => void;
}

/** 신고 사유를 고르는 창. 열 때마다 새로 만들어 앞의 입력이 남지 않는다. */
export function ReportDialog({ gameId, opponent, onClose }: ReportDialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [memo, setMemo] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [memoError, setMemoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const toast = useToast();
  const errorId = useId();
  // 결과는 여기(훅)에서 받는다. 보내는 중에 화면을 옮겨 창이 사라져도 알림은 뜬다.
  const report = useMutation({
    mutationFn: createReport,
    onSuccess: () => {
      toast.show('신고를 접수했어요.', 'success');
      onClose();
    },
    onError: (error) => {
      if (isApiError(error, 'REPORT_ALREADY_SUBMITTED')) {
        toast.show(error.message, 'error');
        onClose();
        return;
      }
      const memoViolation = error instanceof ApiError ? error.fieldErrors().memo : undefined;
      if (memoViolation) {
        setMemoError(memoViolation);
        return;
      }
      setFormError(errorMessage(error));
    },
  });

  // 보내는 동안 닫으면 실패해도 알릴 곳이 없어서 닫지 않는다.
  const close = () => {
    if (!report.isPending) onClose();
  };

  function submit() {
    setFormError(null);
    const text = memo.trim();
    const noReason = reason === null;
    const memoMissing = reason === 'OTHER' && text === '';
    setReasonError(noReason ? '신고 사유를 골라 주세요.' : null);
    setMemoError(memoMissing ? '기타일 때는 설명을 적어 주세요.' : null);
    if (noReason || memoMissing) return;
    report.mutate({ gameId, reason, ...(text ? { memo: text } : {}) });
  }

  return (
    <Modal
      open
      title={`${opponent} 님을 신고할까요?`}
      onClose={close}
      actions={
        <>
          <Button variant="secondary" onClick={close} disabled={report.isPending}>
            취소
          </Button>
          <Button variant="danger" loading={report.isPending} onClick={submit}>
            신고하기
          </Button>
        </>
      }
    >
      <fieldset className="ub-report__reasons" aria-describedby={reasonError ? errorId : undefined}>
        <legend>신고 사유</legend>
        {reportReasons.map((o) => (
          <label key={o.value} className="ub-report__reason">
            <input
              type="radio"
              name="reportReason"
              value={o.value}
              checked={reason === o.value}
              onChange={() => {
                setReason(o.value);
                setReasonError(null);
                setMemoError(null);
              }}
            />
            {o.label}
            {o.value === 'OTHER' && (
              <>
                {' '}
                <span className="ub-report__hint">(설명 필수)</span>
              </>
            )}
          </label>
        ))}
        {reasonError && (
          <p id={errorId} role="alert" className="ub-field__error">
            {reasonError}
          </p>
        )}
      </fieldset>
      <TextArea
        label="설명"
        hint={`${memo.length}/${REPORT_MEMO_MAX}자`}
        maxLength={REPORT_MEMO_MAX}
        value={memo}
        onChange={(e) => {
          setMemo(e.target.value);
          setMemoError(null);
        }}
        error={memoError ?? undefined}
      />
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
    </Modal>
  );
}
