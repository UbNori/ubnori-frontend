import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, TextField } from '@/shared/ui';
import { postLoginPath } from './access';
import { login } from './authApi';
import { useFocusFirstInvalid } from './useFocusFirstInvalid';
import { validateLogin, type FieldErrors, type LoginInput } from './validation';

export function LoginForm() {
  const navigate = useNavigate();
  // 로그인하라고 이 화면으로 보내진 경우 원래 가려던 화면(RouteGuard가 담아 둠).
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  const [values, setValues] = useState<LoginInput>({ email: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<keyof LoginInput>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (auth) => navigate(postLoginPath(auth.accountStatus, from), { replace: true }),
    onError: (error) => {
      // 이메일·비밀번호 중 어느 쪽이 틀렸는지는 서버도 알려 주지 않는다(가입 여부 노출 방지). 폼 전체 오류로 보여 준다.
      const fields = error instanceof ApiError ? error.fieldErrors() : {};
      if (fields.email || fields.password) {
        setErrors({ email: fields.email, password: fields.password });
        focusFirstInvalid();
      } else {
        setFormError(errorMessage(error));
      }
    },
  });

  function change(field: keyof LoginInput, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    mutation.mutate(values);
  }

  return (
    <form ref={formRef} className="ub-stack" onSubmit={submit} noValidate>
      <TextField
        label="이메일"
        type="email"
        name="email"
        autoComplete="username"
        value={values.email}
        onChange={(e) => change('email', e.target.value)}
        error={errors.email}
      />
      <TextField
        label="비밀번호"
        type="password"
        name="password"
        autoComplete="current-password"
        value={values.password}
        onChange={(e) => change('password', e.target.value)}
        error={errors.password}
      />
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
      <Button type="submit" variant="brand" fullWidth loading={mutation.isPending}>
        로그인
      </Button>
      <p className="ub-form-footer">
        아직 계정이 없나요? <Link to={paths.signup}>회원가입</Link>
      </p>
    </form>
  );
}
