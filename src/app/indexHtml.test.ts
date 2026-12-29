import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('index.html의 고정 태그', () => {
  const doc = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
  const meta = (key: string) =>
    doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content') ??
    undefined;

  it('제목·설명과 같은 문장을 쓴다', () => {
    expect(meta('og:title')).toBe(doc.title);
    expect(meta('og:description')).toBe(meta('description'));
    expect(meta('og:type')).toBe('website');
    expect(meta('og:site_name')).toBe('윱놀이');
    expect(meta('og:locale')).toBe('ko_KR');
    expect(meta('og:url')).toBeUndefined();
  });
});
