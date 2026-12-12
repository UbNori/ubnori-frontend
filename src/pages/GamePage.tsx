import { useParams } from 'react-router';
import { paths } from '@/app/paths';
import { useGameConnection } from '@/features/game/connectionContext';
import { gameStore, useGameStore, type ConnectionStatus } from '@/features/game/gameStore';
import { useGame } from '@/features/game/hooks';
import { GameView } from '@/features/game/play/GameView';
import { useGameLooks } from '@/features/game/play/useGameLooks';
import { useGameRecord } from '@/features/game/record/recordApi';
import { useSchoolStanding } from '@/features/game/record/schoolStanding';
import { Button, ButtonLink, JacketHeader, LoadingScreen } from '@/shared/ui';

const CONNECTION_NOTICE: Partial<Record<ConnectionStatus, string>> = {
  connecting: '연결하는 중이에요',
  reconnecting: '연결이 끊겨 다시 연결하는 중이에요',
  closed: '연결이 닫혔어요',
};

const GAME_ERRORS = {
  GAME_NOT_FOUND: '없는 판이에요. 주소를 확인해 주세요.',
  NOT_GAME_PLAYER: '이 판의 참가자가 아니에요.',
} as const;

/** 한 판의 화면. 판을 구독해 서버 상태를 받고, 던지기·이동 요청을 연결로 보낸다(규칙은 서버가 판정한다). */
export function GamePage() {
  const { gameId = '' } = useParams();
  useGame(gameId);
  const connection = useGameConnection();
  const stored = useGameStore((state) => state.game);
  const awaiting = useGameStore((state) => state.awaiting);
  const gameError = useGameStore((state) => state.gameError);
  const syncFailed = useGameStore((state) => state.syncFailed);
  const status = useGameStore((state) => state.connection);

  // 이전 판의 상태가 남아 있을 수 있으니 이 판의 것일 때만 쓴다.
  const game = stored?.gameId === gameId ? stored : null;
  const looks = useGameLooks({ gameId, mySeat: game?.mySeat ?? null });
  // 끝난 판의 점수·양쪽 요약. 저장이 늦을 수 있어 기록이 올 때까지 훅이 알아서 다시 부른다.
  const record = useGameRecord(gameId, game?.phase === 'over');
  // 이 판이 내 학교 기록에 들어갔을 때만 불러오는, 방금 판이 반영된 내 학교의 시즌 위치.
  const schoolStanding = useSchoolStanding(gameId, record);
  const notice = CONNECTION_NOTICE[status];

  const retry = () => {
    gameStore.getState().setSyncFailed(false);
    connection.requestSync();
  };

  let body;
  if (gameError) {
    body = (
      <div className="ub-game__message">
        <p>{GAME_ERRORS[gameError]}</p>
        <ButtonLink to={paths.lobby} variant="secondary">
          로비로
        </ButtonLink>
      </div>
    );
  } else if (!game || game.phase === 'syncing') {
    body = syncFailed ? (
      <div className="ub-game__message">
        <p>판을 불러오지 못했어요.</p>
        <Button variant="secondary" onClick={retry}>
          다시 시도
        </Button>
      </div>
    ) : (
      <LoadingScreen label="판을 불러오는 중이에요" />
    );
  } else {
    body = (
      <GameView
        game={game}
        looks={looks}
        record={record}
        schoolStanding={schoolStanding}
        awaiting={awaiting !== null}
        onThrow={() => void connection.sendThrow()}
        onMove={(result, pieceId) => void connection.sendMove(result, pieceId)}
        onEmote={(code) => connection.sendEmote(code)}
      />
    );
  }

  return (
    <>
      <JacketHeader title="게임" back={{ to: paths.lobby, label: '로비' }} />
      <main className="ub-page">
        <title>게임 · 윱놀이</title>
        {notice && <output className="ub-game__banner">{notice}</output>}
        {body}
      </main>
    </>
  );
}
