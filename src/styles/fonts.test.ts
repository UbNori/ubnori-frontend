// @vitest-environment node
/// <reference types="node" />
import { loadConfigFromFile } from 'vite';
import { describe, expect, it } from 'vitest';

describe('글꼴 빌드 설정', () => {
  // Vite는 작은 파일을 CSS에 그대로 박아 넣는다. 글꼴 조각이 박히면 화면에 쓰지 않는 글자까지 모든 방문자가 받는다.
  it('글꼴 파일은 크기가 작아도 CSS에 박아 넣지 않는다', async () => {
    const loaded = await loadConfigFromFile({ command: 'build', mode: 'production' });
    const limit = loaded?.config.build?.assetsInlineLimit;

    expect(typeof limit).toBe('function');
    if (typeof limit !== 'function') {
      return;
    }
    const tiny = Buffer.alloc(100);
    expect(limit('/fonts/subset.woff2', tiny)).toBe(false);
    expect(limit('/fonts/subset.woff', tiny)).toBe(false);
    // 글꼴이 아닌 파일은 Vite의 기본 판단에 맡긴다.
    expect(limit('/icons/small.svg', tiny)).toBeUndefined();
  });
});
