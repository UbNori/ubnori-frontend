import { describe, expect, it } from 'vitest';
import type { PieceInfo, YutResult } from '../protocol';
import { groupPending, moveCandidates, YUT_NAMES } from './yut';

const on = (id: number, node: number | null): PieceInfo => ({ id, state: 'ON_BOARD', node });
const waiting = (id: number): PieceInfo => ({ id, state: 'WAITING', node: null });
const finished = (id: number): PieceInfo => ({ id, state: 'FINISHED', node: null });

describe('YUT_NAMES', () => {
  it('여섯 결과 모두 서로 다른 한글 한 단어다', () => {
    const names = Object.values(YUT_NAMES);

    expect(names).toHaveLength(6);
    expect(new Set(names).size).toBe(6);
    for (const name of names) {
      expect(name).toMatch(/^[가-힣]+$/);
    }
    expect(YUT_NAMES.BACK_DO).toBe('빽도');
  });
});

describe('groupPending', () => {
  it('종류별 개수를 도·개·걸·윷·모·빽도 순서로 센다', () => {
    const pending: YutResult[] = ['BACK_DO', 'MO', 'DO', 'DO', 'YUT', 'GEOL', 'GAE'];

    expect(groupPending(pending)).toEqual([
      { result: 'DO', count: 2 },
      { result: 'GAE', count: 1 },
      { result: 'GEOL', count: 1 },
      { result: 'YUT', count: 1 },
      { result: 'MO', count: 1 },
      { result: 'BACK_DO', count: 1 },
    ]);
  });

  it('비어 있으면 빈 목록이고 입력을 바꾸지 않는다', () => {
    expect(groupPending([])).toEqual([]);
    const pending: YutResult[] = ['MO', 'DO'];
    groupPending(pending);
    expect(pending).toEqual(['MO', 'DO']);
  });
});

describe('moveCandidates', () => {
  const side = [on(0, 7), on(1, 7), on(2, 9), waiting(3)];

  it('묶음마다 가장 작은 번호 하나와, 가장 작은 대기 말 하나다', () => {
    expect(moveCandidates(side, 'GAE')).toEqual([0, 2, 3]);
  });

  it('빽도는 판 위의 말만 쓴다', () => {
    expect(moveCandidates(side, 'BACK_DO')).toEqual([0, 2]);
  });

  it('판 위에 말이 없으면 빽도의 후보가 없다', () => {
    expect(moveCandidates([waiting(0), waiting(1), waiting(2), finished(3)], 'BACK_DO')).toEqual(
      [],
    );
  });

  it('말이 모두 대기면 앞으로 가는 결과의 후보는 가장 작은 대기 말 하나다', () => {
    expect(moveCandidates([waiting(2), waiting(0), waiting(1), waiting(3)], 'DO')).toEqual([0]);
  });

  it('졸업한 말은 어떤 결과에도 후보가 아니다', () => {
    const done = [finished(0), finished(1), finished(2), finished(3)];

    for (const result of ['DO', 'MO', 'BACK_DO'] as const) {
      expect(moveCandidates(done, result)).toEqual([]);
    }
  });

  it('칸 번호가 없거나 범위 밖인 판 위의 말은 후보가 아니다', () => {
    expect(moveCandidates([on(0, null), on(1, 0), on(2, 29), on(3, 5)], 'DO')).toEqual([3]);
  });

  it('입력 순서가 섞여도 번호 오름차순이고 입력을 바꾸지 않는다', () => {
    const shuffled = [on(3, 9), on(1, 7), waiting(2), on(0, 7)];
    const copy = shuffled.map((piece) => ({ ...piece }));

    expect(moveCandidates(shuffled, 'DO')).toEqual([0, 2, 3]);
    expect(shuffled).toEqual(copy);
  });
});
