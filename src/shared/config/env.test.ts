import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('지정한 API 주소를 쓰고 끝 슬래시를 지운다', () => {
    expect(parseEnv({ VITE_API_BASE_URL: 'https://api.example.com/', DEV: false })).toEqual({
      apiBaseUrl: 'https://api.example.com',
      showSchoolSymbols: false,
    });
    expect(parseEnv({ VITE_API_BASE_URL: ' https://api.example.com:8443// ', DEV: false })).toEqual(
      {
        apiBaseUrl: 'https://api.example.com:8443',
        showSchoolSymbols: false,
      },
    );
  });

  it('개발에서는 비워 두면 로컬 백엔드 주소를 쓴다', () => {
    expect(parseEnv({ DEV: true })).toEqual({
      apiBaseUrl: 'http://localhost:8080',
      showSchoolSymbols: false,
    });
    expect(parseEnv({ VITE_API_BASE_URL: '   ', DEV: true })).toEqual({
      apiBaseUrl: 'http://localhost:8080',
      showSchoolSymbols: false,
    });
  });

  it('개발에서도 지정한 값이 있으면 그 값을 우선한다', () => {
    expect(parseEnv({ VITE_API_BASE_URL: 'http://localhost:9000', DEV: true })).toEqual({
      apiBaseUrl: 'http://localhost:9000',
      showSchoolSymbols: false,
    });
  });

  it('운영 빌드에서 비워 두면 시작할 때 오류를 낸다', () => {
    expect(() => parseEnv({ DEV: false })).toThrow('VITE_API_BASE_URL이 설정되지 않았습니다');
    expect(() => parseEnv({ VITE_API_BASE_URL: '', DEV: false })).toThrow(
      'VITE_API_BASE_URL이 설정되지 않았습니다',
    );
  });

  it('주소 형식이 아니거나 http·https가 아니면 거부한다', () => {
    for (const bad of ['api.example.com', 'localhost:8080', '/api', 'not a url']) {
      expect(() => parseEnv({ VITE_API_BASE_URL: bad, DEV: false })).toThrow('VITE_API_BASE_URL');
    }
    expect(() => parseEnv({ VITE_API_BASE_URL: 'ftp://api.example.com', DEV: false })).toThrow(
      'http 또는 https',
    );
  });
});
