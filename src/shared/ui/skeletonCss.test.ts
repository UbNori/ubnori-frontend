/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/shared/ui/ui.css'), 'utf8');

describe('스켈레톤 CSS의 약속', () => {
  it('글자 줄 자리는 실제 줄(글자 크기의 1.6배)과 높이가 같다', () => {
    expect(css).toMatch(/^\.ub-skeleton--text \{\s*height: 1em;\s*margin-block: 0\.3em;\s*\}/m);
  });

  it('움직임 줄이기에서는 멈춘다', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.ub-skeleton \{\s*animation: none;/,
    );
  });

  it('고대비 모드에서도 자리가 보인다', () => {
    expect(css).toMatch(
      /@media \(forced-colors: active\) \{\s*\.ub-skeleton \{\s*background: GrayText;/,
    );
  });
});
