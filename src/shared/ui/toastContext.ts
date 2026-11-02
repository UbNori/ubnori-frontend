import { createContext, useContext } from 'react';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastApi {
  /** 잠깐 떴다 사라지는 알림. 오류는 스크린리더에 즉시 읽힌다. */
  show: (message: string, tone?: ToastTone) => void;
}

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error('useToast는 ToastProvider 안에서만 쓸 수 있습니다.');
  }
  return api;
}
