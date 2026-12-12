import { describe, expect, it } from 'vitest';
import {
  formatPeriodRange,
  formatWinRate,
  gamesToQualify,
  mySchoolSummary,
  parseRankingParams,
  rankingHref,
} from './rankingView';

const parse = (query: string) => parseRankingParams(new URLSearchParams(query));

describe('parseRankingParams', () => {
  it('비어 있으면 학교 탭·시즌·1쪽', () => {
    expect(parse('')).toEqual({ tab: 'schools', period: 'season', page: 1 });
  });

  it('알려진 값은 그대로 읽는다', () => {
    expect(parse('tab=players&page=3')).toEqual({ tab: 'players', period: 'season', page: 3 });
    expect(parse('tab=mates')).toMatchObject({ tab: 'mates' });
    expect(parse('period=week')).toMatchObject({ period: 'week' });
  });

  it.each([
    ['tab=x', { tab: 'schools' }],
    ['tab=SCHOOLS', { tab: 'schools' }],
    ['tab=', { tab: 'schools' }],
    ['period=year', { period: 'season' }],
    ['period=', { period: 'season' }],
    ['period=WEEK', { period: 'season' }],
    ['page=-3', { page: 1 }],
    ['page=0', { page: 1 }],
    ['page=abc', { page: 1 }],
    ['page=2.5', { page: 1 }],
    ['page=1e9', { page: 1 }],
    ['page=100001', { page: 1 }],
    ['page=', { page: 1 }],
    ['page=3&page=4', { page: 3 }],
    ['page=100000', { page: 100000 }],
  ])('이상한 주소 %s는 기본값으로 읽는다', (query, expected) => {
    expect(parse(query)).toMatchObject(expected);
  });

  it('여러 개가 모두 이상해도 던지지 않는다', () => {
    expect(parse('tab=x&period=year&page=-3&page=abc')).toEqual({
      tab: 'schools',
      period: 'season',
      page: 1,
    });
  });
});

describe('rankingHref', () => {
  it.each([
    [{}, '/ranking'],
    [{ tab: 'schools', period: 'season' }, '/ranking'],
    [{ tab: 'schools', period: 'week' }, '/ranking?period=week'],
    [{ tab: 'players' }, '/ranking?tab=players'],
    [{ tab: 'mates', page: 3 }, '/ranking?tab=mates&page=3'],
    [{ tab: 'players', page: 1 }, '/ranking?tab=players'],
    [{ tab: 'players', period: 'week' }, '/ranking?tab=players'],
    [{ tab: 'schools', page: 3 }, '/ranking'],
    [{ tab: 'schools', period: 'week', page: 3 }, '/ranking?period=week'],
  ] as const)('%j → %s', (next, expected) => {
    expect(rankingHref(next)).toBe(expected);
  });
});

describe('formatWinRate', () => {
  it.each([
    [0.7692, '76.9%'],
    [1, '100.0%'],
    [0, '0.0%'],
    [0.4, '40.0%'],
    [0.285, '28.5%'],
    [0.6667, '66.7%'],
  ])('%s → %s', (rate, expected) => {
    expect(formatWinRate(rate)).toBe(expected);
  });
});

describe('formatPeriodRange', () => {
  it('끝은 포함하지 않으므로 하루 전 서울 날짜로 적는다', () => {
    expect(formatPeriodRange('2026-12-06T15:00:00Z', '2026-12-13T15:00:00Z')).toBe(
      '12월 7일 ~ 12월 13일',
    );
  });

  it('시즌(분기)도 같다', () => {
    expect(formatPeriodRange('2026-09-30T15:00:00Z', '2026-12-31T15:00:00Z')).toBe(
      '10월 1일 ~ 12월 31일',
    );
  });
});

describe('formatPeriodRange 오류 입력', () => {
  it('날짜로 읽을 수 없으면 던지지 않고 빈 글자', () => {
    expect(formatPeriodRange('x', '2026-12-13T15:00:00Z')).toBe('');
    expect(formatPeriodRange('2026-12-06T15:00:00Z', 'y')).toBe('');
  });
});

describe('gamesToQualify', () => {
  it('자격까지 모자란 판 수, 넘으면 0', () => {
    expect(gamesToQualify(5, 20)).toBe(15);
    expect(gamesToQualify(20, 20)).toBe(0);
    expect(gamesToQualify(30, 20)).toBe(0);
  });
});

describe('mySchoolSummary', () => {
  const mine = (over: Record<string, unknown> = {}) => ({
    rank: 3 as number | null,
    university: {
      id: 2,
      name: '학교2대학교',
      shortName: '학교2',
      primaryColor: '#1D4ED8',
      symbolUrl: null,
    },
    wins: 30,
    losses: 20,
    games: 50,
    winRate: 0.6,
    ...over,
  });

  it('내 학교 기록이 없으면 그 기간 기록이 없다고 한다', () => {
    expect(mySchoolSummary(null, 50, 'season')).toBe('내 학교는 아직 이번 시즌 기록이 없어요');
  });

  it('순위가 없으면 남은 판 수를 알려 주고, 기준을 모르면 순위 없음만 적는다', () => {
    expect(mySchoolSummary(mine({ rank: null, games: 1 }), 50, 'season')).toBe(
      '내 학교 · 순위 없음 · 순위까지 49판 더',
    );
    expect(mySchoolSummary(mine({ rank: null }), null, 'season')).toBe('내 학교 · 순위 없음');
  });

  it('순위가 있으면 순위·승패·승률을 적는다', () => {
    expect(mySchoolSummary(mine(), 50, 'season')).toBe('내 학교 · 3위 · 30승 20패 · 60.0%');
  });
});
