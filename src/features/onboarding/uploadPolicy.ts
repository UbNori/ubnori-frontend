/**
 * 증명서 업로드 정책. 백엔드 UploadPolicy와 같다(서버가 다시 검사하므로 여기는 사전 안내용). 바꿀 때는 약관 본문의
 * 안내와 백엔드를 함께 고친다.
 */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** 한 신청에 붙일 수 있는 파일 수(백엔드 신청 요청의 상한). */
export const MAX_FILES = 3;

const TYPE_BY_EXTENSION: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
};
const ALLOWED_TYPES = new Set(Object.values(TYPE_BY_EXTENSION));

/** 파일의 Content-Type. 브라우저가 종류를 비워 주는 경우가 있어 확장자로도 판단한다. 허용하지 않는 파일이면 null. */
export function contentTypeOf(file: Pick<File, 'name' | 'type'>): string | null {
  if (ALLOWED_TYPES.has(file.type)) {
    return file.type;
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  return file.type === '' ? (TYPE_BY_EXTENSION[extension] ?? null) : null;
}

/** 올리기 전 검사. 문제가 있으면 사용자에게 보여 줄 문장, 없으면 null. */
export function validateFile(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (contentTypeOf(file) === null) {
    return 'PDF, JPG, PNG 파일만 올릴 수 있어요.';
  }
  if (file.size === 0) {
    return '빈 파일은 올릴 수 없어요.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return `파일이 너무 커요. ${formatBytes(MAX_FILE_BYTES)} 이하로 올려 주세요.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '')}MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}
