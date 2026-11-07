import { afterEach, describe, expect, it, vi } from 'vitest';
import { putFile, UploadError } from './s3Upload';

/** 필요한 만큼만 흉내 낸 XMLHttpRequest. 테스트가 이벤트를 직접 일으킨다. */
class FakeXhr {
  static last: FakeXhr;
  method = '';
  url = '';
  headers: Record<string, string> = {};
  sent: unknown;
  status = 0;
  aborted = false;
  upload: {
    onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null;
  } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;
  constructor() {
    FakeXhr.last = this;
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    this.sent = body;
  }
  abort() {
    this.aborted = true;
    this.onabort?.();
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function start(signal?: AbortSignal) {
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  const onProgress = vi.fn();
  const file = new Blob(['hello']);
  const promise = putFile({
    url: 'https://s3.example/key?sig=1',
    headers: { 'Content-Type': 'application/pdf' },
    file,
    onProgress,
    signal,
  });
  return { promise, onProgress, file, xhr: FakeXhr.last };
}

describe('S3 직접 업로드', () => {
  it('PUT으로 파일을 보내고 서버가 알려 준 헤더를 그대로 싣는다', async () => {
    const { promise, xhr, file } = start();

    xhr.status = 200;
    xhr.onload?.();
    await promise;

    expect(xhr.method).toBe('PUT');
    expect(xhr.url).toBe('https://s3.example/key?sig=1');
    expect(xhr.headers).toEqual({ 'Content-Type': 'application/pdf' });
    expect(xhr.sent).toBe(file);
  });

  it('진행률을 퍼센트로 알리고 끝나면 100으로 맞춘다', async () => {
    const { promise, xhr, onProgress } = start();

    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 25, total: 100 });
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 50, total: 0 });
    xhr.status = 200;
    xhr.onload?.();
    await promise;

    expect(onProgress.mock.calls.map(([p]) => p)).toEqual([25, 100]);
  });

  it('S3가 거절하면 상태 코드를 담은 오류를 던진다', async () => {
    const { promise, xhr } = start();

    xhr.status = 403;
    xhr.onload?.();

    await expect(promise).rejects.toMatchObject({ name: 'UploadError', status: 403 });
  });

  it('네트워크 오류와 시간 초과는 상태 0으로 알린다', async () => {
    const first = start();
    first.xhr.onerror?.();
    await expect(first.promise).rejects.toBeInstanceOf(UploadError);
    await expect(first.promise).rejects.toMatchObject({ status: 0 });

    const second = start();
    second.xhr.ontimeout?.();
    await expect(second.promise).rejects.toMatchObject({ status: 0 });
  });

  it('취소하면 요청을 중단하고 AbortError를 던진다', async () => {
    const controller = new AbortController();
    const { promise, xhr } = start(controller.signal);

    controller.abort();

    expect(xhr.aborted).toBe(true);
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('이미 취소된 신호면 요청을 보내지 않는다', async () => {
    vi.stubGlobal('XMLHttpRequest', FakeXhr);
    const controller = new AbortController();
    controller.abort();
    FakeXhr.last = undefined as unknown as FakeXhr;

    await expect(
      putFile({
        url: 'u',
        headers: {},
        file: new Blob([]),
        onProgress: vi.fn(),
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(FakeXhr.last).toBeUndefined();
  });
});
