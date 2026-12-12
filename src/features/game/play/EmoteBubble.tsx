import { useEffect, useState } from 'react';
import type { EmoteCode } from '../protocol';
import { EMOTE_SHOW_MS, emoteLabel } from './emotes';
import './play.css';

interface EmoteBubbleProps {
  /** 이 자리에서 마지막으로 받은 이모티콘. 없으면 null. */
  entry: { emote: EmoteCode; receivedAt: number } | null;
  /** 내 자리의 것인지(말풍선이 붙는 쪽·모양이 다르다). */
  mine: boolean;
}

/**
 * 받은 이모티콘을 받은 지 3초 동안 보이는 말풍선. 알림 영역(`<output>`)은 늘 있고 내용만 바뀌어 스크린리더가 읽는다.
 * 재접속·새로고침 뒤 스토어에 남은 옛 이모티콘은 받은 시각으로 걸러진다.
 */
export function EmoteBubble({ entry, mine }: EmoteBubbleProps) {
  const [now, setNow] = useState(() => Date.now());
  const receivedAt = entry?.receivedAt ?? null;

  // 만료 시각에 지금을 갱신해 말풍선을 비운다. 새로 받으면(receivedAt이 바뀌면) 다시 건다.
  useEffect(() => {
    if (receivedAt === null) {
      return;
    }
    const expiresAt = receivedAt + EMOTE_SHOW_MS;
    const wait = expiresAt - Date.now();
    if (wait <= 0) {
      return;
    }
    const timer = setTimeout(() => setNow(Math.max(Date.now(), expiresAt)), wait);
    return () => clearTimeout(timer);
  }, [receivedAt]);

  const label =
    entry !== null && now - entry.receivedAt < EMOTE_SHOW_MS ? emoteLabel(entry.emote) : null;

  return (
    <output className={`ub-emote ${mine ? 'ub-emote--mine' : 'ub-emote--theirs'}`}>
      {label !== null && (
        <>
          <span className="ub-visually-hidden">{mine ? '나: ' : '상대: '}</span>
          {label}
        </>
      )}
    </output>
  );
}
