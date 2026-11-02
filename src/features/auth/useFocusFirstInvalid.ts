import { useEffect, useRef, useState } from 'react';

/**
 * 제출했는데 막혔을 때 첫 번째 잘못된 입력으로 포커스를 옮긴다(키보드·스크린리더 사용자가 오류 위치를 바로 알도록).
 * 오류 상태를 반영한 뒤 `focusFirstInvalid()`를 부르면 다음 화면 갱신 때 이동한다.
 */
export function useFocusFirstInvalid() {
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (attempt > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [attempt]);

  return { formRef, focusFirstInvalid: () => setAttempt((n) => n + 1) };
}
