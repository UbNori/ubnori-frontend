import { describe, expect, it } from 'vitest';
import { validateLogin, validateSignup, type SignupInput } from './validation';

const valid: SignupInput = {
  email: 'yut@example.com',
  password: 'Passw0rd!',
  passwordConfirm: 'Passw0rd!',
  nickname: '윷꾼_1',
};

describe('로그인 입력 검사', () => {
  it('올바르면 오류가 없다', () => {
    expect(validateLogin({ email: 'a@b.co', password: 'x' })).toEqual({});
  });

  it('비었거나 형식이 틀리면 칸별로 알려 준다', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({
      email: '이메일을 입력해 주세요.',
      password: '비밀번호를 입력해 주세요.',
    });
    expect(validateLogin({ email: 'abc', password: 'x' }).email).toBe(
      '이메일 형식이 올바르지 않습니다.',
    );
  });

  it('로그인에는 비밀번호 형식 규칙을 적용하지 않는다(예전 규칙으로 만든 계정도 들어와야 한다)', () => {
    expect(validateLogin({ email: 'a@b.co', password: 'short' })).toEqual({});
  });
});

describe('가입 입력 검사', () => {
  it('올바르면 오류가 없다', () => {
    expect(validateSignup(valid)).toEqual({});
  });

  it.each([
    ['영문만', 'abcdefgh'],
    ['숫자만', '12345678'],
    ['7자', 'Abcde12'],
    ['65자', 'a1'.repeat(32) + 'b'],
    ['한글 포함', 'Passw0rd비밀'],
    ['공백 포함', 'Pass w0rd1'],
  ])('비밀번호가 %s이면 거절한다', (_name, password) => {
    const errors = validateSignup({ ...valid, password, passwordConfirm: password });

    expect(errors.password).toContain('8~64자');
  });

  it('비밀번호 확인이 다르면 확인 칸에 알려 준다', () => {
    expect(validateSignup({ ...valid, passwordConfirm: 'Different1' })).toEqual({
      passwordConfirm: '비밀번호가 서로 다릅니다.',
    });
  });

  it('비밀번호 자체가 틀렸으면 확인 칸은 탓하지 않는다', () => {
    const errors = validateSignup({ ...valid, password: 'short', passwordConfirm: '' });

    expect(errors.password).toBeDefined();
    expect(errors.passwordConfirm).toBeUndefined();
  });

  it.each(['가', '열세글자닉네임입니다열세글자', '윷 꾼', '윷꾼!'])(
    '닉네임 "%s"는 거절한다',
    (nickname) => {
      expect(validateSignup({ ...valid, nickname }).nickname).toContain('2~12자');
    },
  );

  it.each(['윷꾼', 'yut_1', '가나다라마바사아자차카타'])('닉네임 "%s"는 허용한다', (nickname) => {
    expect(validateSignup({ ...valid, nickname }).nickname).toBeUndefined();
  });
});
