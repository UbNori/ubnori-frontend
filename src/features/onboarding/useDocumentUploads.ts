import { useCallback, useEffect, useReducer, useRef } from 'react';
import { errorMessage } from '@/shared/api';
import { putFile, UploadError } from './s3Upload';
import { contentTypeOf, MAX_FILES, validateFile } from './uploadPolicy';
import { requestUploadUrl } from './verificationApi';

export interface UploadItem {
  id: number;
  file: File;
  status: 'uploading' | 'done' | 'error';
  /** 0~100. */
  progress: number;
  /** 올리기를 마치면 서버에 알려 줄 저장 키. */
  key?: string;
  error?: string;
}

type Action =
  | { type: 'add'; item: UploadItem }
  | { type: 'progress'; id: number; progress: number }
  | { type: 'done'; id: number; key: string }
  | { type: 'fail'; id: number; error: string }
  | { type: 'retry'; id: number }
  | { type: 'remove'; id: number };

function reducer(items: UploadItem[], action: Action): UploadItem[] {
  switch (action.type) {
    case 'add':
      return [...items, action.item];
    case 'remove':
      return items.filter((i) => i.id !== action.id);
    default:
      return items.map((i) => {
        if (i.id !== action.id) return i;
        switch (action.type) {
          case 'progress':
            return { ...i, progress: action.progress };
          case 'done':
            return { ...i, status: 'done', progress: 100, key: action.key, error: undefined };
          case 'fail':
            return { ...i, status: 'error', error: action.error };
          case 'retry':
            return { ...i, status: 'uploading', progress: 0, error: undefined };
        }
      });
  }
}

/** S3가 거절했을 때 사용자에게 보여 줄 문장. 403이면 보통 업로드 URL의 유효 시간(5분)이 지난 것이다. */
function uploadFailureMessage(error: unknown): string {
  if (error instanceof UploadError) {
    return error.status === 403
      ? '업로드 시간이 지났어요. 다시 시도해 주세요.'
      : `${error.message} 다시 시도해 주세요.`;
  }
  return errorMessage(error);
}

/**
 * 증명서 파일 올리기. 파일마다 `업로드 URL 발급 → S3에 직접 PUT`을 하고, 파일별 진행률·성공(저장 키)·실패를 들고 있다.
 * 다시 시도하면 **새 업로드 URL을 받아** 처음부터 올린다(URL은 5분만 유효하고 한 번 실패한 URL을 믿을 수 없어서).
 */
export function useDocumentUploads() {
  const [items, dispatch] = useReducer(reducer, []);
  const nextId = useRef(1);
  const controllers = useRef(new Map<number, AbortController>());
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const run = useCallback(async (id: number, file: File) => {
    const controller = new AbortController();
    controllers.current.set(id, controller);
    try {
      const contentType = contentTypeOf(file);
      if (contentType === null) throw new Error('PDF, JPG, PNG 파일만 올릴 수 있어요.');
      const url = await requestUploadUrl(contentType, file.size, controller.signal);
      await putFile({
        url: url.uploadUrl,
        headers: url.headers,
        file,
        signal: controller.signal,
        onProgress: (progress) => dispatch({ type: 'progress', id, progress }),
      });
      dispatch({ type: 'done', id, key: url.key });
    } catch (error) {
      if (controller.signal.aborted) return; // 사용자가 지운 파일
      dispatch({ type: 'fail', id, error: uploadFailureMessage(error) });
    } finally {
      controllers.current.delete(id);
    }
  }, []);

  /**
   * 파일들을 목록에 더하고 올리기를 시작한다. 정책을 어기는 파일(종류·크기·개수)은 올리지 않고 사유를 모아 돌려준다.
   */
  const addFiles = useCallback(
    (files: File[]): string[] => {
      const problems: string[] = [];
      let count = itemsRef.current.length;
      for (const file of files) {
        if (count >= MAX_FILES) {
          problems.push(
            `증명서는 최대 ${MAX_FILES}개까지 올릴 수 있어요. "${file.name}"은 올리지 않았어요.`,
          );
          continue;
        }
        const problem = validateFile(file);
        if (problem) {
          problems.push(`"${file.name}": ${problem}`);
          continue;
        }
        count += 1;
        const id = nextId.current++;
        dispatch({ type: 'add', item: { id, file, status: 'uploading', progress: 0 } });
        void run(id, file);
      }
      return problems;
    },
    [run],
  );

  const retry = useCallback(
    (id: number) => {
      const item = itemsRef.current.find((i) => i.id === id);
      if (!item || item.status !== 'error') return;
      dispatch({ type: 'retry', id });
      void run(id, item.file);
    },
    [run],
  );

  /** 목록에서 지운다. 올리는 중이면 중단한다(이미 올라간 파일은 서버가 신청에 쓰지 않으면 쓰이지 않는다). */
  const remove = useCallback((id: number) => {
    controllers.current.get(id)?.abort();
    dispatch({ type: 'remove', id });
  }, []);

  useEffect(() => {
    const active = controllers.current;
    return () => active.forEach((c) => c.abort());
  }, []);

  return { items, addFiles, retry, remove };
}

/** 올린 파일로 신청할 수 있는지, 아직 아니면 무엇을 해야 하는지. */
export function uploadState(items: UploadItem[]): { ready: boolean; hint: string | null } {
  if (items.length === 0) {
    return { ready: false, hint: '증명서를 한 개 이상 올리면 신청할 수 있어요.' };
  }
  if (items.some((i) => i.status === 'uploading')) {
    return { ready: false, hint: '파일을 올리는 중이에요. 끝나면 신청할 수 있어요.' };
  }
  if (items.some((i) => i.status === 'error')) {
    return { ready: false, hint: '올리지 못한 파일을 다시 시도하거나 삭제해 주세요.' };
  }
  return { ready: true, hint: null };
}
