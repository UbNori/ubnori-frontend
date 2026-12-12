import { paths } from '@/app/paths';

/** 서버가 받는 가장 뒤의 쪽(0부터 100000)에 맞춘 화면의 마지막 쪽 번호. */
const MAX_PAGE = 100_001;

/** 주소의 `?page=`(1부터). 1 이상의 정수가 아니면 1쪽이다. */
export function parsePage(search: URLSearchParams): number {
  const raw = search.get('page') ?? '';
  const page = /^\d+$/.test(raw) ? Number(raw) : 1;
  return page >= 1 ? Math.min(page, MAX_PAGE) : 1;
}

export function myPageHref(page: number): string {
  return page > 1 ? `${paths.me}?page=${page}` : paths.me;
}

/** `+16`·`-12`·`±0`. 점수에 넣지 않은 판이면 null. */
export function formatMmrDelta(delta: number | null): string | null {
  if (delta === null) {
    return null;
  }
  if (delta === 0) {
    return '±0';
  }
  return delta > 0 ? `+${delta}` : `${delta}`;
}

/** 내 시간대의 `12월 12일`. 올해가 아니면 연도를 붙인다(작년 판이 올해처럼 보이지 않게). */
export function formatEndedDate(iso: string | null, now: Date = new Date()): string | null {
  const date = iso === null ? null : new Date(iso);
  if (date === null || Number.isNaN(date.getTime())) {
    return null;
  }
  const day = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear() ? day : `${date.getFullYear()}년 ${day}`;
}
