import { describe, expect, it } from 'vitest';
import { roleFromAccessToken } from './role';

/** 서명은 보지 않으므로 테스트용 토큰은 가운데(payload)만 맞으면 된다. */
function token(claims: unknown): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `header.${payload}.signature`;
}

describe('토큰에서 역할 읽기', () => {
  it('role 클레임을 읽는다', () => {
    expect(roleFromAccessToken(token({ sub: '1', role: 'ADMIN' }))).toBe('ADMIN');
    expect(roleFromAccessToken(token({ sub: '1', role: 'USER' }))).toBe('USER');
  });

  it('base64url(- _ 와 패딩 없음)로 인코딩된 한글 등도 읽는다', () => {
    // 길이를 4의 배수가 아니게 만들어 패딩 복원도 함께 확인한다.
    expect(roleFromAccessToken(token({ sub: '1', role: 'USER', pad: '?>?>?>' }))).toBe('USER');
  });

  it.each([
    ['토큰 없음', null],
    ['빈 문자열', ''],
    ['점이 없는 문자열', 'abc'],
    ['JSON이 아닌 payload', 'a.bm90LWpzb24.c'],
    ['payload가 깨진 문자', 'a.!!!.c'],
    ['알 수 없는 역할', token({ role: 'ROOT' })],
    ['role 없음', token({ sub: '1' })],
    ['객체가 아닌 payload', token('text')],
  ])('%s이면 null', (_name, value) => {
    expect(roleFromAccessToken(value)).toBeNull();
  });
});
