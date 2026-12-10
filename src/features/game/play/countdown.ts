import { useEffect, useState } from 'react';

const TICK_MS = 250;

/**
 * 마감까지 남은 초(올림). 마감이 없으면 null, 이미 지났으면 0이다.
 * `clockOffset`은 서버 시계가 내 시계보다 앞선 ms이므로 서버의 지금은 `now + clockOffset`이다.
 */
export function remainingSeconds(
  deadline: number | null,
  clockOffset: number,
  now: number,
): number | null {
  if (deadline === null) {
    return null;
  }
  return Math.max(0, Math.ceil((deadline - (now + clockOffset)) / 1000));
}

/** 남은 초를 보여 주기 위한 훅. 초 단위 값이 바뀔 때만 다시 그리고, 마감이 없으면 타이머를 만들지 않는다. */
export function useRemainingSeconds(deadline: number | null, clockOffset: number): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (deadline === null) {
      return;
    }
    const secondsAt = (at: number) => remainingSeconds(deadline, clockOffset, at);
    const sync = () => {
      const current = Date.now();
      setNow((previous) => (secondsAt(previous) === secondsAt(current) ? previous : current));
    };
    sync();
    const timer = setInterval(sync, TICK_MS);
    return () => clearInterval(timer);
  }, [deadline, clockOffset]);

  return remainingSeconds(deadline, clockOffset, now);
}
