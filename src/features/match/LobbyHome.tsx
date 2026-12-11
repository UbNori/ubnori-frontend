import { useState, type FormEvent } from 'react';
import { paths } from '@/app/paths';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import { Button, ButtonLink, TextField } from '@/shared/ui';
import { useGameStore } from '../game/gameStore';
import type { Lobby, LobbyBusy } from './useLobby';
import { useFocusOnMount } from './useFocusOnMount';
import './lobby.css';

function connectionNotice(status: string): string {
  if (status === 'reconnecting') {
    return '다시 연결하는 중이에요';
  }
  if (status === 'closed') {
    return '연결이 닫혔어요. 새로고침해 주세요.';
  }
  return '연결하는 중이에요';
}

/** 로비의 시작 화면: 진행 중인 판 카드, 빠른 대전, 친선전 방 만들기, 코드로 입장. */
export function LobbyHome({ lobby }: { lobby: Lobby }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const connection = useGameStore((state) => state.connection);
  const [code, setCode] = useState('');

  const locked = !lobby.connected || lobby.busy !== null || lobby.ongoing !== null;
  const loading = (kind: LobbyBusy) => lobby.busy === kind;

  function submit(event: FormEvent) {
    event.preventDefault();
    lobby.joinRoom(code);
  }

  return (
    <div className="ub-lobby">
      {lobby.ongoing && (
        <section className="ub-lobby__panel ub-lobby__ongoing" aria-labelledby="ub-ongoing-title">
          <h2 id="ub-ongoing-title" className="ub-lobby__title">
            진행 중인 판이 있어요
          </h2>
          <p className="ub-lobby__opponent">
            <SchoolBadge school={lobby.ongoing.opponent.university} />
            <span className="ub-lobby__opponent-text">
              <strong>{lobby.ongoing.opponent.nickname}</strong>
              <br />
              {lobby.ongoing.opponent.university.name}
            </span>
          </p>
          <Button onClick={lobby.resume}>진행 중인 판으로</Button>
        </section>
      )}

      <section className="ub-lobby__panel">
        <h2 ref={heading} tabIndex={-1} className="ub-lobby__title">
          어떻게 시작할까요?
        </h2>
        {!lobby.connected && (
          <output className="ub-lobby__notice">{connectionNotice(connection)}</output>
        )}
        <div className="ub-lobby__actions">
          <Button disabled={locked} loading={loading('quick')} onClick={lobby.startQuick}>
            빠른 대전
          </Button>
          <Button
            variant="secondary"
            disabled={locked}
            loading={loading('create')}
            onClick={lobby.createRoom}
          >
            친선전 방 만들기
          </Button>
        </div>
        <form className="ub-lobby__join" onSubmit={submit}>
          <TextField
            className="ub-lobby__code-field"
            label="초대 코드"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoCapitalize="characters"
            autoComplete="off"
            inputMode="text"
            spellCheck={false}
            enterKeyHint="go"
            hint="친구가 알려 준 6자리 코드를 입력해요."
          />
          <Button type="submit" variant="secondary" disabled={locked} loading={loading('join')}>
            입장
          </Button>
        </form>
        {lobby.error && (
          <p role="alert" className="ub-lobby__error">
            {lobby.error}
          </p>
        )}
      </section>
      {lobby.ongoing === null && (
        <ButtonLink variant="secondary" to={paths.ranking}>
          랭킹 보기
        </ButtonLink>
      )}
    </div>
  );
}
