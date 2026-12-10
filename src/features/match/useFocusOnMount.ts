import { useEffect, useRef } from 'react';

/** 화면이 나타나면 그 제목으로 초점을 옮겨, 화면이 바뀐 것을 스크린리더·키보드 사용자가 알게 한다. */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
