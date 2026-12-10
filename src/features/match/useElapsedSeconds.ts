import { useEffect, useState } from 'react';

const TICK_MS = 250;

/** 초를 `m:ss`로(`581` → `9:41`). */
export function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const elapsedAt = (startedAt: number, now: number) =>
  Math.max(0, Math.floor((now - startedAt) / 1000));

/** `startedAt`(로컬 ms)부터 지난 초. 초가 바뀔 때만 다시 그린다. */
export function useElapsedSeconds(startedAt: number): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const sync = () => {
      const current = Date.now();
      setNow((previous) =>
        elapsedAt(startedAt, previous) === elapsedAt(startedAt, current) ? previous : current,
      );
    };
    sync();
    const timer = setInterval(sync, TICK_MS);
    return () => clearInterval(timer);
  }, [startedAt]);

  return elapsedAt(startedAt, now);
}
