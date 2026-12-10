import { LobbyHome } from '@/features/match/LobbyHome';
import { QueueWaiting } from '@/features/match/QueueWaiting';
import { RoomWaiting } from '@/features/match/RoomWaiting';
import { useLobby } from '@/features/match/useLobby';
import { JacketHeader } from '@/shared/ui';

/** 로비: 빠른 대전 줄·친선전 방을 시작하고, 기다리다 짝이 지어지면 판으로 넘어간다. */
export function LobbyPage() {
  const lobby = useLobby();
  const { phase } = lobby;

  let body;
  if (phase.kind === 'queue') {
    body = (
      <QueueWaiting
        startedAt={phase.startedAt}
        connected={lobby.connected}
        busy={lobby.busy}
        error={lobby.error}
        onCancel={lobby.cancel}
      />
    );
  } else if (phase.kind === 'room') {
    body = (
      <RoomWaiting
        code={phase.code}
        expiresAt={phase.expiresAt}
        busy={lobby.busy}
        error={lobby.error}
        onClose={lobby.cancel}
      />
    );
  } else {
    body = <LobbyHome lobby={lobby} />;
  }

  return (
    <>
      <JacketHeader title="로비" />
      <main className="ub-page ub-page--narrow">
        <title>로비 · 윱놀이</title>
        {body}
      </main>
    </>
  );
}
