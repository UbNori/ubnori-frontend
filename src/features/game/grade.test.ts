import { describe, expect, it } from 'vitest';
import { completionLabel } from './grade';

describe('completionLabel', () => {
  it('들어온 말 수만큼 학년 수료를 표기하고, 넷이 다 들어오면 졸업이다', () => {
    expect([0, 1, 2, 3, 4].map(completionLabel)).toEqual([
      '수료 전',
      '1학년 수료',
      '2학년 수료',
      '3학년 수료',
      '4학년 수료 · 졸업',
    ]);
  });
});
