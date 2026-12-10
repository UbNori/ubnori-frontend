import { useRemainingSeconds } from '@/features/game/play/countdown';
import { Button, useToast } from '@/shared/ui';
import { copyText } from './clipboard';
import { formatClock } from './useElapsedSeconds';
import { useFocusOnMount } from './useFocusOnMount';
import type { LobbyBusy } from './useLobby';
import './lobby.css';

interface RoomWaitingProps {
  code: string;
  /** 방이 닫히는 시각(로컬 ms). 모르면 null. */
  expiresAt: number | null;
  busy: LobbyBusy | null;
  /** 방 닫기가 실패했을 때의 이유. */
  error: string | null;
  onClose(): void;
}

/** 친선전 방을 만든 사람이 손님을 기다리는 화면. */
export function RoomWaiting({ code, expiresAt, busy, error, onClose }: RoomWaitingProps) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const remaining = useRemainingSeconds(expiresAt, 0);
  const toast = useToast();

  async function copy() {
    const copied = await copyText(code);
    toast.show(
      copied ? '코드를 복사했어요' : '복사하지 못했어요. 코드를 직접 선택해 주세요',
      copied ? 'success' : 'error',
    );
  }

  return (
    <section className="ub-lobby__panel ub-wait">
      <h2 ref={heading} tabIndex={-1} className="ub-lobby__title">
        친구에게 이 코드를 알려 주세요
      </h2>
      {/* 글자 사이는 CSS로 띄운다. 복사하는 글과 화면 글은 붙여 쓴 그대로다. */}
      <p className="ub-room__code" aria-hidden="true">
        {code}
      </p>
      <p className="ub-visually-hidden">코드: {[...code].join(' ')}</p>
      {remaining !== null && (
        <p className="ub-wait__time">
          {remaining === 0 ? '방이 곧 닫혀요' : `남은 시간 ${formatClock(remaining)}`}
        </p>
      )}
      {error && (
        <p role="alert" className="ub-lobby__error">
          {error}
        </p>
      )}
      <div className="ub-lobby__row">
        <Button variant="primary" onClick={() => void copy()}>
          코드 복사
        </Button>
        <Button variant="secondary" loading={busy === 'cancel'} onClick={onClose}>
          방 닫기
        </Button>
      </div>
    </section>
  );
}
