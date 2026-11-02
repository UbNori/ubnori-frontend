import { describe, expect, it } from 'vitest';
import { ApiError } from './ApiError';
import { shouldRetry } from './queryClient';

describe('조회 재시도 규칙', () => {
  it.each([400, 403, 404, 409])('%i 같은 4xx는 다시 시도하지 않는다', (status) => {
    expect(shouldRetry(0, new ApiError(status, 'X', '실패'))).toBe(false);
  });

  it('네트워크·서버 오류는 두 번까지 다시 시도한다', () => {
    const network = new ApiError(0, 'NETWORK_ERROR', '실패');
    const server = new ApiError(500, 'INTERNAL_ERROR', '실패');

    expect(shouldRetry(0, network)).toBe(true);
    expect(shouldRetry(1, server)).toBe(true);
    expect(shouldRetry(2, server)).toBe(false);
  });
});
