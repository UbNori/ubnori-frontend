import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, TextField } from '@/shared/ui';
import type { UseMutationResult } from '@tanstack/react-query';
import type { AuthResponse } from '@/shared/api';

interface MfaCodeFormProps {
  mutation: UseMutationResult<AuthResponse, Error, string>;
  submitLabel: string;
  /** 서버가 코드 이외의 사유(예: 등록 상태가 어긋남)로 거절했을 때, 호출한 화면이 따로 처리할 기회를 준다. */
  onError?: (error: ApiError) => void;
}

/** 인증 앱의 6자리 코드를 받는 칸과 제출 버튼. 등록 화면과 로그인 뒤 코드 입력 화면이 함께 쓴다. */
export function MfaCodeForm({ mutation, submitLabel, onError }: MfaCodeFormProps) {
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!/^\d{6}$/.test(code)) {
      setFieldError('인증 앱에 나온 6자리 숫자를 입력해 주세요.');
      return;
    }
    setFieldError(null);
    mutation.mutate(code, {
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'INVALID_MFA_CODE') {
          setFieldError(error.message);
          setCode('');
          return;
        }
        if (error instanceof ApiError) onError?.(error);
        setFormError(errorMessage(error));
      },
    });
  }

  return (
    <form className="ub-stack" onSubmit={submit} noValidate>
      <TextField
        className="adm-code"
        label="인증 코드"
        name="code"
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        hint="인증 앱에 나온 6자리 숫자예요. 30초마다 바뀌어요."
        value={code}
        // 숫자만, 붙여넣은 공백·하이픈은 버린다
        onChange={(e) => {
          setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
          setFieldError(null);
        }}
        error={fieldError ?? undefined}
      />
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
      <Button type="submit" fullWidth loading={mutation.isPending}>
        {submitLabel}
      </Button>
    </form>
  );
}
