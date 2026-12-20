import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { errorMessage, isApiError } from '@/shared/api';
import { Button, Modal, useToast } from '@/shared/ui';
import { reportsKey, useResolveReport, useUnsuspend, type ReportDetail } from './api';

type Ask = 'SUSPEND' | 'RESET_NICKNAME' | 'DISMISS' | 'UNSUSPEND';

/** 그 사이 상태가 바뀌었을 때의 코드(다른 관리자의 처리, 대상의 탈퇴). 창을 닫고 최신 상태를 보인다. */
const CONFLICTS = ['REPORT_ALREADY_HANDLED', 'USER_NOT_SUSPENDED', 'TARGET_WITHDRAWN'];

function question(ask: Ask, { nickname, accountStatus }: ReportDetail['target']) {
  switch (ask) {
    case 'SUSPEND':
      return {
        title: '정지할까요?',
        body:
          accountStatus === 'SUSPENDED'
            ? `${nickname}님은 이미 정지 상태예요. 이 신고만 정지 조치로 끝나요.`
            : `${nickname}님을 정지해요. 바로 게임을 이용할 수 없고, 해제할 때까지 로그인도 할 수 없어요.`,
        confirm: '정지하기',
        done: '정지했어요.',
      };
    case 'RESET_NICKNAME':
      return {
        title: '닉네임을 바꿀까요?',
        body: `지금 닉네임 '${nickname}'이 임시 닉네임(이용자 + 숫자)으로 바뀌어요.`,
        confirm: '바꾸기',
        done: '닉네임을 바꿨어요.',
      };
    case 'DISMISS':
      return {
        title: '기각할까요?',
        body: `신고를 기각해요. ${nickname}님에게는 아무 일도 없어요.`,
        confirm: '기각하기',
        done: '기각했어요.',
      };
    case 'UNSUSPEND':
      return {
        title: '정지를 풀까요?',
        body: `${nickname}님이 다시 로그인하고 게임할 수 있게 돼요.`,
        confirm: '해제하기',
        done: '정지를 풀었어요.',
      };
  }
}

/** 조치·정지 해제 단추와 확인 창. 단추가 사라져도 창의 결과를 받도록 늘 그려 둔다. */
export function ReportActions({ detail }: { detail: ReportDetail }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const open = detail.status === 'OPEN';
  const suspended = detail.target.accountStatus === 'SUSPENDED';
  // 탈퇴한 회원은 제재할 수 없다(서버가 409로 막는다). 신고는 기각으로 닫는다.
  const withdrawn = detail.target.accountStatus === 'WITHDRAWN';
  return (
    <>
      {open && withdrawn && <p>탈퇴한 회원이라 기각만 할 수 있어요.</p>}
      {(open || suspended) && (
        <div className="adm-actions adm-actions--wrap">
          {open && !withdrawn && (
            <>
              <Button variant="danger" onClick={() => setAsk('SUSPEND')}>
                정지
              </Button>
              <Button onClick={() => setAsk('RESET_NICKNAME')}>닉네임 변경</Button>
            </>
          )}
          {open && (
            <Button variant="secondary" onClick={() => setAsk('DISMISS')}>
              기각
            </Button>
          )}
          {suspended && (
            <Button variant="secondary" onClick={() => setAsk('UNSUSPEND')}>
              정지 해제
            </Button>
          )}
        </div>
      )}
      {ask && <ConfirmDialog ask={ask} detail={detail} onClose={() => setAsk(null)} />}
    </>
  );
}

function ConfirmDialog({
  ask,
  detail,
  onClose,
}: {
  ask: Ask;
  detail: ReportDetail;
  onClose: () => void;
}) {
  const resolve = useResolveReport(detail.id);
  const unsuspend = useUnsuspend(detail.target.userId);
  const queryClient = useQueryClient();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  // 창을 연 때의 문구를 유지한다(성공해 상태가 바뀌어도 글이 달라지지 않게).
  const [text] = useState(() => question(ask, detail.target));
  const pending = resolve.isPending || unsuspend.isPending;
  const close = () => {
    if (!pending) onClose();
  };

  function confirm() {
    setError(null);
    const callbacks = {
      onSuccess: () => {
        toast.show(text.done, 'success');
        onClose();
      },
      onError: (e: Error) => {
        if (isApiError(e) && CONFLICTS.includes(e.code)) {
          toast.show(e.message, 'error');
          onClose();
          void queryClient.invalidateQueries({ queryKey: reportsKey });
          return;
        }
        setError(errorMessage(e));
      },
    };
    if (ask === 'UNSUSPEND') unsuspend.mutate(undefined, callbacks);
    else resolve.mutate(ask, callbacks);
  }

  return (
    <Modal
      open
      title={text.title}
      onClose={close}
      actions={
        <>
          <Button variant="secondary" onClick={close} disabled={pending}>
            취소
          </Button>
          <Button
            variant={ask === 'SUSPEND' ? 'danger' : 'primary'}
            loading={pending}
            onClick={confirm}
          >
            {text.confirm}
          </Button>
        </>
      }
    >
      <p>{text.body}</p>
      {error && (
        <p role="alert" className="ub-form-error">
          {error}
        </p>
      )}
    </Modal>
  );
}
