import './play.css';

interface TurnPanelProps {
  /** 내 차례인지. 모르면(스냅샷 전 등) null. */
  myTurn: boolean | null;
  /** 이번 행동의 마감까지 남은 초. 없으면 null. */
  secondsLeft: number | null;
  /** 상대가 연결을 잃었으면 기권까지 남은 초(모르면 null)를 담은 객체, 아니면 null. */
  opponentAbsent: { secondsLeft: number | null } | null;
  /** 서버가 시간 초과로 대신 행동했다. */
  autoPlayed: boolean;
}

/** 누구 차례인지, 남은 시간, 상대 접속 끊김과 자동 진행 알림. 남은 시간은 매초 읽히지 않게 live 영역이 아니다. */
export function TurnPanel({ myTurn, secondsLeft, opponentAbsent, autoPlayed }: TurnPanelProps) {
  return (
    <div className="ub-turn">
      {myTurn !== null && (
        <p className={`ub-turn__who${myTurn ? ' ub-turn__who--mine' : ''}`}>
          {myTurn ? '내 차례예요' : '상대 차례예요'}
        </p>
      )}
      {secondsLeft !== null && <p className="ub-turn__time">{`남은 시간 ${secondsLeft}초`}</p>}
      {opponentAbsent && (
        <>
          {/* 알림 문구만 live 영역에 둔다. 매초 바뀌는 남은 초는 밖에 두어 스크린리더가 매초 읽지 않게 한다. */}
          <output className="ub-turn__notice">상대가 연결을 잃었어요</output>
          {opponentAbsent.secondsLeft !== null && (
            <p className="ub-turn__time">{`${opponentAbsent.secondsLeft}초 뒤 기권`}</p>
          )}
        </>
      )}
      {autoPlayed && <output className="ub-turn__notice">시간 초과로 자동 진행됐어요</output>}
    </div>
  );
}
