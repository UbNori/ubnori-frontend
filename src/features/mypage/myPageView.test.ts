import { describe, expect, it } from 'vitest';
import { formatEndedDate, formatMmrDelta, myPageHref, parsePage } from './myPageView';

describe('parsePage', () => {
  it.each([
    ['', 1],
    ['page=abc', 1],
    ['page=0', 1],
    ['page=-1', 1],
    ['page=1.5', 1],
    ['page=2abc', 1],
    ['page=3', 3],
    // 서버는 100000쪽(0부터)까지만 받는다.
    ['page=999999999', 100001],
  ])('"%s"는 %i쪽', (query, page) => {
    expect(parsePage(new URLSearchParams(query))).toBe(page);
  });
});

describe('myPageHref', () => {
  it('첫 쪽은 주소에 쪽을 붙이지 않는다', () => {
    expect(myPageHref(1)).toBe('/me');
    expect(myPageHref(3)).toBe('/me?page=3');
  });
});

describe('formatMmrDelta', () => {
  it('부호를 붙이고, 0은 ±0, 점수에 안 넣은 판은 null', () => {
    expect([16, -12, 0, null].map(formatMmrDelta)).toEqual(['+16', '-12', '±0', null]);
  });
});

describe('formatEndedDate', () => {
  const now = new Date('2026-12-20T12:00:00Z');

  it('올해면 월·일만, 해가 다르면 연도까지 보인다', () => {
    expect(formatEndedDate('2026-12-12T12:00:00Z', now)).toBe('12월 12일');
    expect(formatEndedDate('2025-06-15T12:00:00Z', now)).toBe('2025년 6월 15일');
  });

  it('없거나 읽을 수 없으면 null', () => {
    expect(formatEndedDate(null, now)).toBeNull();
    expect(formatEndedDate('nope', now)).toBeNull();
  });
});
