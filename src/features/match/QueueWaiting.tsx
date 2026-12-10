import { Button, Spinner } from '@/shared/ui';
import type { LobbyBusy } from './useLobby';
import { formatClock, useElapsedSeconds } from './useElapsedSeconds';
import { useFocusOnMount } from './useFocusOnMount';
import './lobby.css';

interface QueueWaitingProps {
  /** 줄에 선 시각(로컬 ms). */
  startedAt: number;
  connected: boolean;
  busy: LobbyBusy | null;
  /** 취소가 실패했을 때의 이유. */
  error: string | null;
  onCancel(): void;
}

/** 빠른 대전 줄에서 상대를 기다리는 화면. */
export function QueueWaiting({ startedAt, connected, busy, error, onCancel }: QueueWaitingProps) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const elapsed = useElapsedSeconds(startedAt);
  return (
    <section className="ub-lobby__panel ub-wait">
      <Spinner decorative />
      <h2 ref={heading} tabIndex={-1} className="ub-lobby__title">
        상대를 찾는 중이에요
      </h2>
      {/* 매초 바뀌는 글이라 알림 영역 밖에 둔다. */}
      <p className="ub-wait__time">기다린 시간 {formatClock(elapsed)}</p>
      {!connected && (
        <output className="ub-lobby__notice">연결이 끊겨 다시 연결하는 중이에요</output>
      )}
      {error && (
        <p role="alert" className="ub-lobby__error">
          {error}
        </p>
      )}
      <Button variant="secondary" loading={busy === 'cancel'} onClick={onCancel}>
        취소
      </Button>
    </section>
  );
}
