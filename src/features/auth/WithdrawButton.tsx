import { useMutation } from '@tanstack/react-query';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { api, ApiError, errorMessage, isApiError } from '@/shared/api';
import { Button, Modal, TextField, useToast } from '@/shared/ui';
import { withdraw } from './authApi';
import './withdraw.css';

/** 눈에 띄지 않는 `회원 탈퇴` 버튼. 누르면 비밀번호를 다시 받는 확인 창을 연다. */
export function WithdrawButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" className="ub-withdraw" onClick={() => setOpen(true)}>
        회원 탈퇴
      </Button>
      {open && <WithdrawDialog onClose={() => setOpen(false)} />}
    </>
  );
}

/** 열 때마다 새로 만들어 앞의 입력과 오류가 남지 않는다. */
function WithdrawDialog({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const formId = useId();
  const navigate = useNavigate();
  const toast = useToast();

  function failPassword(message: string) {
    setPasswordError(message);
    inputRef.current?.focus();
  }

  const leave = useMutation({
    mutationFn: withdraw,
    // 서버는 탈퇴를 커밋한 뒤 응답하기 전까지 다른 요청을 401로 막는다. 그것을 로그인 만료로 처리하지 않는다.
    onMutate: () => api.session.holdExpiry(),
    onSettled: (_data, _error, _password, release) => release?.(),
    // 첫 화면으로 먼저 옮기고 로그인 상태를 지운다. 순서가 바뀌면 지우는 순간 라우트 가드가 로그인 화면으로 보낸다.
    onSuccess: async () => {
      await navigate(paths.home, { replace: true, flushSync: true });
      toast.show('탈퇴가 끝났어요.', 'success');
      api.session.clear();
    },
    onError: (error) => {
      const violation = error instanceof ApiError ? error.fieldErrors().password : undefined;
      if (violation) {
        failPassword(violation);
      } else if (isApiError(error, 'WITHDRAW_PASSWORD_MISMATCH')) {
        failPassword(error.message);
      } else {
        setFormError(errorMessage(error));
      }
    },
  });

  // 보내는 동안 닫으면 실패해도 알릴 곳이 없어서 닫지 않는다.
  const close = () => {
    if (!leave.isPending) onClose();
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    if (leave.isPending) return;
    setFormError(null);
    setPasswordError(null);
    if (password === '') {
      failPassword('비밀번호를 입력해 주세요.');
      return;
    }
    leave.mutate(password);
  }

  return (
    <Modal
      open
      title="정말 탈퇴할까요?"
      onClose={close}
      actions={
        <>
          <Button variant="secondary" onClick={close} disabled={leave.isPending}>
            취소
          </Button>
          <Button variant="danger" type="submit" form={formId} loading={leave.isPending}>
            탈퇴하기
          </Button>
        </>
      }
    >
      <p>탈퇴하면 되돌릴 수 없어요.</p>
      <ul className="ub-withdraw__notes">
        <li>이메일·비밀번호·닉네임과 올린 증명서 파일을 지워요.</li>
        <li>지난 판은 상대에게 '탈퇴한 회원'으로 남고, 학교 점수와 동의·심사 기록은 남아요.</li>
      </ul>
      <form id={formId} noValidate onSubmit={submit}>
        <TextField
          ref={inputRef}
          label="비밀번호"
          type="password"
          autoComplete="current-password"
          maxLength={64}
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setPasswordError(null);
          }}
          error={passwordError ?? undefined}
        />
      </form>
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
    </Modal>
  );
}
