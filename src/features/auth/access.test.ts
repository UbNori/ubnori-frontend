import { describe, expect, it } from 'vitest';
import { ApiError, type AccountStatus, type AuthResponse } from '@/shared/api';
import { decideAccess, homePathFor, postLoginPath, serverProblem, type Access } from './access';
import type { Role } from './role';

function member(accountStatus: AccountStatus): AuthResponse {
  return {
    userId: 1,
    nickname: '윷꾼',
    accountStatus,
    accessToken: 't',
    tokenType: 'Bearer',
    expiresIn: 1800,
  };
}

const allow = { allow: true };
const to = (redirectTo: string) => ({ allow: false, redirectTo });

describe('상태별 시작 화면', () => {
  it.each([
    ['ACTIVE', '/lobby'],
    ['PENDING_VERIFICATION', '/onboarding'],
    ['UNDER_REVIEW', '/onboarding'],
    ['REJECTED', '/onboarding'],
    ['SUSPENDED', '/'],
    ['WITHDRAWN', '/'],
  ] as const)('%s는 %s로 보낸다', (status, path) => {
    expect(homePathFor(status)).toBe(path);
  });
});

describe('로그인 뒤 갈 화면', () => {
  it('인증을 마친 회원은 원래 가려던 화면으로 돌려보낸다', () => {
    expect(postLoginPath('ACTIVE', '/ranking')).toBe('/ranking');
  });

  it('인증 전이면 가려던 화면과 상관없이 학적 인증으로 보낸다', () => {
    expect(postLoginPath('PENDING_VERIFICATION', '/ranking')).toBe('/onboarding');
  });

  it.each(['https://evil.example', '//evil.example', 'javascript:alert(1)', 42, undefined, ''])(
    '안전하지 않거나 없는 목적지 %j는 무시하고 기본 화면으로 보낸다',
    (from) => {
      expect(postLoginPath('ACTIVE', from)).toBe('/lobby');
    },
  );
});

describe('접근 규칙', () => {
  // [접근 수준, 비회원, PENDING, UNDER_REVIEW, REJECTED, ACTIVE 일반, ACTIVE 관리자]
  it.each<[Access, ...unknown[]]>([
    [
      'guest',
      allow,
      to('/onboarding'),
      to('/onboarding'),
      to('/onboarding'),
      to('/lobby'),
      to('/lobby'),
    ],
    ['signedIn', to('/login'), allow, allow, allow, to('/lobby'), to('/lobby')],
    ['active', to('/login'), to('/onboarding'), to('/onboarding'), to('/onboarding'), allow, allow],
    [
      'admin',
      to('/login'),
      to('/onboarding'),
      to('/onboarding'),
      to('/onboarding'),
      to('/lobby'),
      allow,
    ],
  ])('%s 화면', (access, anon, pending, review, rejected, active, admin) => {
    const role = (r: Role) => r;
    expect(decideAccess(access, null, null)).toEqual(anon);
    expect(decideAccess(access, member('PENDING_VERIFICATION'), role('USER'))).toEqual(pending);
    expect(decideAccess(access, member('UNDER_REVIEW'), role('USER'))).toEqual(review);
    expect(decideAccess(access, member('REJECTED'), role('USER'))).toEqual(rejected);
    expect(decideAccess(access, member('ACTIVE'), role('USER'))).toEqual(active);
    expect(decideAccess(access, member('ACTIVE'), role('ADMIN'))).toEqual(admin);
  });

  it('인증 전 관리자는 관리자 화면에 못 들어간다(역할만으로 열어 주지 않는다)', () => {
    expect(decideAccess('admin', member('PENDING_VERIFICATION'), 'ADMIN')).toEqual(
      to('/onboarding'),
    );
  });

  it('역할을 읽을 수 없으면 관리자로 보지 않는다', () => {
    expect(decideAccess('admin', member('ACTIVE'), null)).toEqual(to('/lobby'));
  });

  it('정지된 계정은 비회원처럼 다룬다', () => {
    expect(decideAccess('active', member('SUSPENDED'), 'USER')).toEqual(to('/login'));
    expect(decideAccess('guest', member('SUSPENDED'), 'USER')).toEqual(allow);
  });

  it('로그인 화면에서 돌아가는 곳을 따른다(인증을 마친 회원만)', () => {
    expect(decideAccess('guest', member('ACTIVE'), 'USER', '/ranking')).toEqual(to('/ranking'));
    expect(decideAccess('guest', member('PENDING_VERIFICATION'), 'USER', '/ranking')).toEqual(
      to('/onboarding'),
    );
  });
});

describe('serverProblem: 서버 문제인지', () => {
  it.each([
    [new ApiError(0, 'NETWORK_ERROR', ''), 'unreachable'],
    [new ApiError(0, 'TIMEOUT', ''), 'unreachable'],
    [new ApiError(500, 'INTERNAL_ERROR', ''), 'unreachable'],
    [new ApiError(502, 'UNKNOWN_ERROR', ''), 'unreachable'],
    [new ApiError(503, 'UNKNOWN_ERROR', ''), 'maintenance'],
    [new ApiError(403, 'FORBIDDEN', ''), null],
    [new ApiError(429, 'UNKNOWN_ERROR', ''), null],
    [new Error('bug'), null],
    [null, null],
  ])('%s → %s', (error, expected) => {
    expect(serverProblem(error)).toBe(expected);
  });
});
