import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, TextField, useToast } from '@/shared/ui';
import { postLoginPath } from './access';
import { signup } from './authApi';
import { useFocusFirstInvalid } from './useFocusFirstInvalid';
import { validateSignup, type FieldErrors, type SignupInput } from './validation';

type Field = keyof SignupInput;

export function SignupForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const [values, setValues] = useState<SignupInput>({
    email: '',
    password: '',
    passwordConfirm: '',
    nickname: '',
  });
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();

  const mutation = useMutation({
    mutationFn: signup,
    onSuccess: (auth) => {
      if (auth) {
        navigate(postLoginPath(auth.accountStatus), { replace: true });
      } else {
        // 가입은 됐지만 이어진 자동 로그인이 실패했다. 다시 가입하지 않도록 로그인 화면으로 안내한다.
        toast.show('가입이 완료되었습니다. 로그인해 주세요.', 'success');
        navigate(paths.login, { replace: true });
      }
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.code === 'EMAIL_ALREADY_EXISTS') {
          setErrors({ email: error.message });
          return focusFirstInvalid();
        }
        if (error.code === 'NICKNAME_ALREADY_EXISTS') {
          setErrors({ nickname: error.message });
          return focusFirstInvalid();
        }
        const fields = error.fieldErrors();
        if (Object.keys(fields).length > 0) {
          setErrors({ email: fields.email, password: fields.password, nickname: fields.nickname });
          return focusFirstInvalid();
        }
      }
      setFormError(errorMessage(error));
    },
  });

  function change(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    setFormError(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateSignup(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      focusFirstInvalid();
      return;
    }
    mutation.mutate({
      email: values.email,
      password: values.password,
      nickname: values.nickname,
    });
  }

  return (
    <form ref={formRef} className="ub-stack" onSubmit={submit} noValidate>
      <TextField
        label="이메일"
        type="email"
        name="email"
        autoComplete="email"
        value={values.email}
        onChange={(e) => change('email', e.target.value)}
        error={errors.email}
      />
      <TextField
        label="비밀번호"
        type="password"
        name="password"
        autoComplete="new-password"
        hint="영문과 숫자를 포함해 8~64자"
        value={values.password}
        onChange={(e) => change('password', e.target.value)}
        error={errors.password}
      />
      <TextField
        label="비밀번호 확인"
        type="password"
        name="passwordConfirm"
        autoComplete="new-password"
        value={values.passwordConfirm}
        onChange={(e) => change('passwordConfirm', e.target.value)}
        error={errors.passwordConfirm}
      />
      <TextField
        label="닉네임"
        name="nickname"
        autoComplete="nickname"
        hint="한글, 영문, 숫자, _ 로 2~12자"
        value={values.nickname}
        onChange={(e) => change('nickname', e.target.value)}
        error={errors.nickname}
      />
      {formError && (
        <p role="alert" className="ub-form-error">
          {formError}
        </p>
      )}
      <Button type="submit" variant="brand" fullWidth loading={mutation.isPending}>
        가입하기
      </Button>
      <p className="ub-form-footer">
        이미 계정이 있나요? <Link to={paths.login}>로그인</Link>
      </p>
    </form>
  );
}
