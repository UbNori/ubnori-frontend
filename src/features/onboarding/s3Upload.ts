/** S3 업로드에 실패했다. `status`가 0이면 네트워크·시간 초과, 아니면 S3가 준 HTTP 상태. */
export class UploadError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'UploadError';
    this.status = status;
  }
}

interface PutFileOptions {
  url: string;
  /** 서버가 알려 준 헤더(Content-Type). 서명에 묶여 있어 그대로 실어야 한다. */
  headers: Record<string, string>;
  file: Blob;
  /** 0~100. */
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * 서명된 URL로 파일을 S3에 직접 올린다. fetch는 업로드 진행률을 알려 주지 않아 XMLHttpRequest를 쓴다.
 * 취소하면 AbortError를 던진다. Content-Length는 브라우저가 파일 크기로 붙이므로 직접 달지 않는다.
 */
export function putFile({ url, headers, file, onProgress, signal }: PutFileOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('업로드를 취소했습니다.', 'AbortError'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new UploadError(xhr.status, `저장소가 업로드를 거절했습니다(${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new UploadError(0, '네트워크 오류로 업로드하지 못했습니다.'));
    xhr.ontimeout = () => reject(new UploadError(0, '업로드 시간이 너무 오래 걸렸습니다.'));
    xhr.onabort = () => reject(new DOMException('업로드를 취소했습니다.', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}
