import type { EmoteCode } from '../protocol';

/** 서버가 받는 이모티콘 코드와 보여 줄 문구(서버 README "이모티콘"의 뜻 그대로). 칩은 이 순서로 나온다. */
export const EMOTES: readonly { code: EmoteCode; label: string }[] = [
  { code: 'GOOD_LUCK', label: '행운을 빌어요' },
  { code: 'NICE', label: '멋져요' },
  { code: 'WOW', label: '대단해요' },
  { code: 'OOPS', label: '아차' },
  { code: 'THANKS', label: '고마워요' },
  { code: 'SORRY', label: '미안해요' },
  { code: 'CHEER', label: '응원해요' },
  { code: 'GG', label: '수고했어요' },
];

/** 받은 이모티콘을 말풍선으로 보이는 시간. */
export const EMOTE_SHOW_MS = 3000;
/** 보낸 뒤 다시 보내지 못하게 잠그는 시간(서버 쿨다운 `ubnori.game.emote.cooldown` 기본값과 같다). */
export const EMOTE_LOCK_MS = 2000;

/** 표에 없는 코드(서버가 늘렸거나 잘못 보낸 값)면 null. */
export function emoteLabel(code: string): string | null {
  return EMOTES.find((emote) => emote.code === code)?.label ?? null;
}
