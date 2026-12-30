import { afterEach, describe, expect, it } from 'vitest';
import { env, parseEnv } from '@/shared/config/env';
import { symbolSrc } from './symbolSrc';

const url = '/api/universities/1/symbol?v=a';

describe('교표 주소', () => {
  afterEach(() => {
    env.showSchoolSymbols = false;
  });

  it('기본은 교표를 쓰지 않는다', () => {
    expect(parseEnv({ DEV: true }).showSchoolSymbols).toBe(false);
    expect(symbolSrc(url)).toBeNull();
  });

  it.each(['', 'false', '1', 'TRUE'])('설정이 "%s"이면 켜지지 않는다', (value) => {
    expect(parseEnv({ DEV: true, VITE_SHOW_SCHOOL_SYMBOLS: value }).showSchoolSymbols).toBe(false);
  });

  it('설정으로 켜면 API 주소를 붙인다', () => {
    expect(parseEnv({ DEV: true, VITE_SHOW_SCHOOL_SYMBOLS: 'true' }).showSchoolSymbols).toBe(true);
    env.showSchoolSymbols = true;

    expect(symbolSrc(url)).toBe(`${env.apiBaseUrl}${url}`);
    expect(symbolSrc(null)).toBeNull();
  });
});
