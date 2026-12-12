import { describe, expect, it } from 'vitest';
import { EMOTES, EMOTE_LOCK_MS, EMOTE_SHOW_MS, emoteLabel } from './emotes';

describe('이모티콘 표', () => {
  it('서버가 정한 코드 8개를 순서대로, 서버가 정한 뜻의 문구로 담는다', () => {
    expect(EMOTES.map((e) => [e.code, e.label])).toEqual([
      ['GOOD_LUCK', '행운을 빌어요'],
      ['NICE', '멋져요'],
      ['WOW', '대단해요'],
      ['OOPS', '아차'],
      ['THANKS', '고마워요'],
      ['SORRY', '미안해요'],
      ['CHEER', '응원해요'],
      ['GG', '수고했어요'],
    ]);
  });

  it('코드로 문구를 찾고, 표에 없는 코드는 null', () => {
    expect(emoteLabel('GG')).toBe('수고했어요');
    expect(emoteLabel('NOPE')).toBeNull();
  });

  it('말풍선은 3초, 보낸 뒤 잠금은 2초', () => {
    expect(EMOTE_SHOW_MS).toBe(3000);
    expect(EMOTE_LOCK_MS).toBe(2000);
  });
});
