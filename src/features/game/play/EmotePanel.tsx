import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/shared/ui';
import type { EmoteCode } from '../protocol';
import { EMOTES, EMOTE_LOCK_MS } from './emotes';
import './play.css';

interface EmotePanelProps {
  /** 이모티콘을 보낸다. 연결이 없어 못 보냈으면 false. */
  onSend(code: EmoteCode): boolean;
}

/**
 * 이모티콘 고르기: "이모티콘" 버튼으로 칩을 펼치고, 칩을 누르면 보내고 접는다. 서버는 같은 회원이 2초 안에 또 보내면 거절하므로
 * 보낸 뒤 2초 동안 버튼을 잠근다. 잠금은 `disabled`가 아니라 `aria-disabled`라서 키보드 포커스를 잃지 않는다.
 */
export function EmotePanel({ onSend }: EmotePanelProps) {
  const [open, setOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const lockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const groupId = useId();

  useEffect(
    () => () => {
      if (lockTimer.current !== null) {
        clearTimeout(lockTimer.current);
      }
    },
    [],
  );

  function send(code: EmoteCode) {
    if (!onSend(code)) {
      return;
    }
    setOpen(false);
    setLocked(true);
    toggleRef.current?.focus();
    lockTimer.current = setTimeout(() => {
      lockTimer.current = null;
      setLocked(false);
    }, EMOTE_LOCK_MS);
  }

  return (
    <div className="ub-emote-panel">
      <button
        ref={toggleRef}
        type="button"
        className="ub-btn ub-btn--secondary ub-emote-panel__toggle"
        aria-expanded={open}
        aria-controls={open ? groupId : undefined}
        aria-disabled={locked || undefined}
        onClick={() => {
          if (!locked) {
            setOpen((value) => !value);
          }
        }}
      >
        이모티콘
      </button>
      {open && (
        <div
          id={groupId}
          role="group"
          aria-label="이모티콘 보내기"
          className="ub-emote-panel__chips"
        >
          {EMOTES.map((emote) => (
            <Button key={emote.code} variant="secondary" onClick={() => send(emote.code)}>
              {emote.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
