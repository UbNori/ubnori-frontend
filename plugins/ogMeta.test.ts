import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ogTags, siteUrl } from './ogMeta.ts';

const attrs = (url: string | null) =>
  Object.fromEntries(
    ogTags(url).map((tag) => [tag.attrs?.property ?? tag.attrs?.name, tag.attrs?.content]),
  );

describe('siteUrl: 배포 주소', () => {
  it.each([
    [undefined, null],
    ['', null],
    ['   ', null],
    ['https://ubnori.example', 'https://ubnori.example'],
    ['https://ubnori.example///', 'https://ubnori.example'],
    ['HTTPS://UbNori.example', 'https://ubnori.example'],
    ['http://localhost:4173', 'http://localhost:4173'],
  ])('%j → %j', (value, expected) => {
    expect(siteUrl(value)).toBe(expected);
  });

  it.each([
    'ubnori.example',
    'ftp://ubnori.example',
    '/',
    // 그림은 사이트 뿌리에 있어, 뒤에 무엇이 붙으면 그림 주소가 깨진다.
    'https://ubnori.example/login',
    'https://ubnori.example?utm=1',
    'https://ubnori.example/#home',
    'https://user:pw@ubnori.example',
  ])('%j는 거부한다', (value) => {
    expect(() => siteUrl(value)).toThrow('VITE_SITE_URL');
  });
});

describe('ogTags: 빌드할 때 넣는 태그', () => {
  it('주소가 없으면 그림 태그 없이 작은 카드다', () => {
    expect(attrs(null)).toEqual({ 'twitter:card': 'summary' });
  });

  it('주소가 있으면 그림과 크기·대체 글을 넣고 큰 카드다', () => {
    expect(attrs('https://ubnori.example')).toEqual({
      'twitter:card': 'summary_large_image',
      'og:image': 'https://ubnori.example/og-image.png',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': '윱놀이 — 우리 학교 이름 걸고, 윷 한 판',
    });
  });
});

describe('미리보기 그림', () => {
  it('태그에 적은 크기의 PNG 그림이 public에 있다', () => {
    const png = readFileSync('public/og-image.png');
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  });
});
