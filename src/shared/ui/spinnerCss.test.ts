/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/shared/ui/ui.css'), 'utf8');

describe('스피너 CSS의 약속', () => {
  // 공용 규칙은 시간만 0.01ms로 줄여, 무한 반복은 매 화면 아무 각도로나 그려져 깜빡인다.
  it('움직임 줄이기에서는 돌지 않는다', () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s*\.ub-spinner \{\s*animation: none;/,
    );
  });
});
