import { useEffect, useRef } from 'react';
import { Button } from '@/shared/ui';
import type { TurnInfo, YutResult } from '../protocol';
import { groupPending, YUT_NAMES } from './yut';
import './play.css';

interface ActionPanelProps {
  turn: TurnInfo;
  myTurn: boolean;
  /** 요청을 보내고 방송을 기다리는 중. 모든 조작이 잠긴다. */
  awaiting: boolean;
  /** 이동 단계에서 고른 결과. */
  selected: YutResult | null;
  onSelect(result: YutResult): void;
  onThrow(): void;
}

function hintFor(turn: TurnInfo, myTurn: boolean, kinds: number): string | null {
  if (!myTurn) {
    // 차례 문구는 TurnPanel이 이미 말하므로(스크린리더가 두 번 읽지 않게) 여기서는 잠긴 이유만 말한다.
    return '차례를 기다리는 중이에요';
  }
  if (turn.throwsLeft > 0) {
    return turn.pending.length > 0 ? '한 번 더 던질 수 있어요' : '윷을 던지세요';
  }
  if (turn.pending.length > 0) {
    return kinds > 1 ? '쓸 결과를 고르고 움직일 말을 누르세요' : '움직일 말을 누르세요';
  }
  return null;
}

/**
 * 던지기 버튼과 쌓인 결과 칩. 던질 기회가 남았으면 던지는 단계, 없고 결과가 쌓여 있으면 움직이는 단계다(서버가 준 `turn`을
 * 그대로 읽는다). 잠금 조건: 내 차례가 아니거나 방송을 기다리는 중.
 */
export function ActionPanel({
  turn,
  myTurn,
  awaiting,
  selected,
  onSelect,
  onThrow,
}: ActionPanelProps) {
  const throwing = turn.throwsLeft > 0;
  const moving = !throwing && turn.pending.length > 0;
  const chips = groupPending(turn.pending);
  const hint = hintFor(turn, myTurn, chips.length);
  const canAct = myTurn && !awaiting;

  // 던지기 버튼처럼 초점이 있던 조작이 사라지면 초점이 body로 떨어져 키보드 사용자가 처음부터 다시 Tab 해야 한다.
  // 이 영역에 초점이 있었는데 사라졌다면 영역 자체로 옮긴다(다른 곳에 초점이 있으면 건드리지 않는다).
  const area = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  useEffect(() => {
    const track = (event: FocusEvent) => {
      hadFocus.current = area.current?.contains(event.target as Node) ?? false;
    };
    document.addEventListener('focusin', track);
    return () => document.removeEventListener('focusin', track);
  }, []);
  useEffect(() => {
    if (hadFocus.current && (!document.activeElement || document.activeElement === document.body)) {
      area.current?.focus();
    }
  }, [throwing, moving, awaiting, myTurn]);

  return (
    <div
      className="ub-action"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label="조작"
      tabIndex={-1}
      ref={area}
    >
      {chips.length > 0 && (
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        <div className="ub-action__chips" role="group" aria-label="쌓인 결과">
          {chips.map(({ result, count }) => (
            <button
              key={result}
              type="button"
              className="ub-chip"
              aria-pressed={selected === result}
              disabled={!(moving && canAct)}
              onClick={() => onSelect(result)}
            >
              {`${YUT_NAMES[result]} ×${count}`}
            </button>
          ))}
        </div>
      )}
      {throwing && (
        <Button
          className="ub-action__throw"
          variant="brand"
          disabled={!canAct}
          loading={awaiting}
          onClick={onThrow}
        >
          윷 던지기
        </Button>
      )}
      {/* 단계가 바뀔 때만 글이 바뀌는 live 영역: 던진 뒤·내 차례가 왔을 때 스크린리더가 읽는다. */}
      <output className="ub-action__hint">{hint}</output>
    </div>
  );
}
