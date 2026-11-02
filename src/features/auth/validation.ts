/**
 * 입력 검사. 백엔드(SignupRequest, LoginRequest)의 규칙을 그대로 따라 서버에 가기 전에 알려 준다.
 * 서버가 최종 판단하므로, 서버가 더 엄격하게 거절하는 경우는 응답의 필드 오류로 같은 칸에 보여 준다.
 */
export type FieldErrors<K extends string> = Partial<Record<K, string>>;

// 서버(@Email)보다 느슨하게 둔다. 형식이 애매한 주소를 화면이 먼저 막지 않고 서버 판단에 맡긴다.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 영문과 숫자를 모두 포함한 8~64자. 한 글자가 1바이트인 문자(영문·숫자·특수문자)만 허용한다(BCrypt가 72바이트까지만 읽는다).
const PASSWORD = /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,64}$/;
const NICKNAME = /^[가-힣a-zA-Z0-9_]{2,12}$/;

function validateEmail(email: string): string | undefined {
  if (!email.trim()) return '이메일을 입력해 주세요.';
  if (email.length > 255) return '이메일은 255자 이하여야 합니다.';
  if (!EMAIL.test(email.trim())) return '이메일 형식이 올바르지 않습니다.';
}

export interface LoginInput {
  email: string;
  password: string;
}

export function validateLogin(input: LoginInput): FieldErrors<keyof LoginInput> {
  const errors: FieldErrors<keyof LoginInput> = {};
  const email = validateEmail(input.email);
  if (email) errors.email = email;
  if (!input.password) errors.password = '비밀번호를 입력해 주세요.';
  else if (input.password.length > 64) errors.password = '비밀번호는 64자 이하여야 합니다.';
  return errors;
}

export interface SignupInput extends LoginInput {
  passwordConfirm: string;
  nickname: string;
}

export function validateSignup(input: SignupInput): FieldErrors<keyof SignupInput> {
  const errors: FieldErrors<keyof SignupInput> = {};
  const email = validateEmail(input.email);
  if (email) errors.email = email;

  if (!input.password) {
    errors.password = '비밀번호를 입력해 주세요.';
  } else if (!PASSWORD.test(input.password)) {
    errors.password = '비밀번호는 영문과 숫자를 포함한 8~64자의 영문·숫자·특수문자여야 합니다.';
  }

  // 비밀번호가 비었거나 형식이 틀렸을 때는 확인 칸을 탓하지 않는다. 한 번에 한 가지씩 알려 준다.
  if (!errors.password && input.passwordConfirm !== input.password) {
    errors.passwordConfirm = '비밀번호가 서로 다릅니다.';
  }

  if (!input.nickname) {
    errors.nickname = '닉네임을 입력해 주세요.';
  } else if (!NICKNAME.test(input.nickname)) {
    errors.nickname = '닉네임은 한글, 영문, 숫자, _ 로 2~12자여야 합니다.';
  }
  return errors;
}
