import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { paths } from '@/app/paths';
import { LobbyHome } from '@/features/match/LobbyHome';
import { LobbyMyCard } from '@/features/match/LobbyMyCard';
import { LobbySchoolTop } from '@/features/match/LobbySchoolTop';
import { QueueWaiting } from '@/features/match/QueueWaiting';
import { RoomWaiting } from '@/features/match/RoomWaiting';
import { useLobby } from '@/features/match/useLobby';
import { JacketHeader } from '@/shared/ui';

/** 로비: 빠른 대전 줄·친선전 방을 시작하고, 기다리다 짝이 지어지면 판으로 넘어간다. */
export function LobbyPage() {
  const lobby = useLobby();
  const { phase } = lobby;
  const navigate = useNavigate();
  const rematch = (useLocation().state as { rematch?: boolean } | null)?.rematch === true;
  const handled = useRef(false);

  // 결과 화면의 "다시 하기"로 들어왔다: 서버 확인이 끝나고 연결되면 한 번만 빠른 대전을 시작하고 표시를 지운다
  // (새로고침·뒤로 가기에서 다시 시작하지 않게). 진행 중인 판·기다리던 줄/방이 있으면 시작하지 않고 표시만 지운다.
  const { checked, connected, ongoing, busy, startQuick } = lobby;
  const idle = phase.kind === 'idle';
  useEffect(() => {
    if (!rematch || handled.current || !checked) {
      return;
    }
    if (idle && ongoing === null && busy === null) {
      if (!connected) {
        return;
      }
      startQuick();
    } else if (busy !== null) {
      return;
    }
    handled.current = true;
    navigate(paths.lobby, { replace: true, state: null });
  }, [rematch, checked, connected, idle, ongoing, busy, startQuick, navigate]);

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
    body = (
      <>
        <LobbyHome lobby={lobby} />
        {/* 줄·방 확인이 끝난 뒤에 그린다: 대기 중이던 사람에게 잠깐 보였다 사라지며 요청만 보내지 않게. */}
        {checked && (
          <div className="ub-lobby__extras">
            <LobbyMyCard />
            <LobbySchoolTop />
          </div>
        )}
      </>
    );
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
