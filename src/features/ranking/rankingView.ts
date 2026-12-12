import { paths } from '@/app/paths';
import type { RankingPeriod, SchoolEntry } from './rankingApi';

export type RankingTab = 'schools' | 'players' | 'mates';

export interface RankingParams {
  tab: RankingTab;
  period: RankingPeriod;
  /** 1부터. 서버에는 0부터 보낸다. */
  page: number;
}

export const PERIOD_LABEL: Record<RankingPeriod, string> = {
  season: '이번 시즌',
  week: '이번 주',
};

/** 서버가 받는 가장 큰 쪽(0부터 100000)에 맞춘 상한. 넘으면 기본값으로 본다. */
const MAX_PAGE = 100_000;

const TABS: readonly RankingTab[] = ['schools', 'players', 'mates'];

/** 주소의 값을 읽는다. 모르는 값·범위 밖 값은 모두 기본값이라 어떤 주소에서도 화면이 깨지지 않는다. */
export function parseRankingParams(search: URLSearchParams): RankingParams {
  const tab = search.get('tab');
  const page = search.get('page');
  return {
    tab: TABS.find((known) => known === tab) ?? 'schools',
    period: search.get('period') === 'week' ? 'week' : 'season',
    page: page !== null && /^[1-9]\d*$/.test(page) && Number(page) <= MAX_PAGE ? Number(page) : 1,
  };
}

/** 그 탭에 필요한 값만 담은 주소. 기본값은 생략한다(`/ranking`이 학교 탭·시즌). */
export function rankingHref(next: {
  tab?: RankingTab;
  period?: RankingPeriod;
  page?: number;
}): string {
  const tab = next.tab ?? 'schools';
  const query = new URLSearchParams();
  if (tab !== 'schools') {
    query.set('tab', tab);
  }
  if (tab === 'schools' && next.period === 'week') {
    query.set('period', 'week');
  }
  if (tab !== 'schools' && next.page !== undefined && next.page > 1) {
    query.set('page', String(next.page));
  }
  const text = query.toString();
  return text ? `${paths.ranking}?${text}` : paths.ranking;
}

/** 서버의 승률(0~1)을 소수 한 자리 퍼센트로. */
export function formatWinRate(rate: number): string {
  return `${(rate * 100).toFixed(1)}%`;
}

const day = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Seoul',
});

/** 기간을 "12월 7일 ~ 12월 13일"로. 서버의 끝은 포함하지 않는 순간이라 1ms 앞 날짜를 쓴다. */
export function formatPeriodRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const lastMoment = new Date(new Date(endIso).getTime() - 1);
  if (Number.isNaN(start.getTime()) || Number.isNaN(lastMoment.getTime())) {
    return '';
  }
  return `${day.format(start)} ~ ${day.format(lastMoment)}`;
}

/** 순위 자격까지 모자란 판 수. */
export function gamesToQualify(games: number, minGames: number): number {
  return Math.max(0, minGames - games);
}

/** 내 학교의 위치 한 줄. 랭킹 화면과 로비가 같은 문구를 쓴다. */
export function mySchoolSummary(
  me: SchoolEntry | null,
  minGames: number | null,
  period: RankingPeriod,
): string {
  if (me === null) {
    return `내 학교는 아직 ${PERIOD_LABEL[period]} 기록이 없어요`;
  }
  if (me.rank === null) {
    return minGames === null
      ? '내 학교 · 순위 없음'
      : `내 학교 · 순위 없음 · 순위까지 ${gamesToQualify(me.games, minGames)}판 더`;
  }
  return `내 학교 · ${me.rank}위 · ${me.wins}승 ${me.losses}패 · ${formatWinRate(me.winRate)}`;
}
