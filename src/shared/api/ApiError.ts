import type { ApiErrorCode, FieldViolation } from './types';

/**
 * API 요청 실패. 서버가 준 에러 코드·메시지를 그대로 담고, 서버에 닿지 못한 경우는
 * status 0과 NETWORK_ERROR / TIMEOUT 코드를 쓴다. message는 사용자에게 보여 줘도 되는 한국어 문장이다.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | (string & {});
  readonly details: FieldViolation[];

  constructor(
    status: number,
    code: ApiErrorCode | (string & {}),
    message: string,
    details: FieldViolation[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** 필드별 오류를 { 필드: 이유 } 로 바꾼다. 폼의 입력별 오류 표시에 쓴다. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.field, d.reason]));
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

const FALLBACK_MESSAGE = '알 수 없는 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.';

/** 어떤 오류든 사용자에게 보여 줄 문장으로 바꾼다. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
}
