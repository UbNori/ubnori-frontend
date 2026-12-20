/** 백엔드 공통 응답 형식 (ApiResponse). 성공이면 data, 실패면 error가 채워진다. */
export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: FieldViolation[];
  };
}

export interface FieldViolation {
  field: string;
  reason: string;
}

export type AccountStatus =
  'PENDING_VERIFICATION' | 'UNDER_REVIEW' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'WITHDRAWN';

/** 로그인·토큰 재발급 응답. Refresh 토큰은 HttpOnly 쿠키로만 오고 본문에는 없다. */
export interface AuthResponse {
  userId: number;
  nickname: string;
  accountStatus: AccountStatus;
  accessToken: string;
  tokenType: 'Bearer';
  /** Access 토큰 유효 시간(초). */
  expiresIn: number;
}

/** 백엔드가 내려주는 에러 코드. 화면이 분기에 쓰는 것만 적었고, 모르는 코드는 문자열로 온다. */
export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_ALREADY_EXISTS'
  | 'NICKNAME_ALREADY_EXISTS'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_SUSPENDED'
  | 'VERIFICATION_REQUIRED'
  | 'INVALID_REFRESH_TOKEN'
  | 'WITHDRAW_PASSWORD_MISMATCH'
  | 'TARGET_WITHDRAWN'
  // 서버가 아니라 클라이언트가 만드는 코드
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNKNOWN_ERROR';
