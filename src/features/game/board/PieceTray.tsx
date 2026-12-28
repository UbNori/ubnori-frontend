import { completionLabel } from '@/features/game/grade';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import type { SchoolLook } from '@/features/university/api';
import './board.css';

interface PieceTrayProps {
  look: SchoolLook;
  /** 내 대기석(금색 실선)인지 상대 대기석(남색 점선)인지. */
  mine: boolean;
  /** 입학 대기 중인 말의 수(아직 오르지 않았거나 잡혀서 돌아온 말). */
  waiting: number;
  /** 판을 마친(날아서 들어온) 말의 수. */
  finished: number;
  /** 있고 대기 말이 있으면 "새 말 올리기" 버튼을 보인다(내 대기석에서 입학 대기 말로 움직일 때). */
  onPickWaiting?: () => void;
}

function Pieces({
  look,
  count,
  finished,
}: {
  look: SchoolLook;
  count: number;
  finished?: boolean;
}) {
  return (
    <span className="ub-tray__pieces">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={`ub-tray__piece${finished ? ' ub-tray__piece--finished' : ''}`}
        >
          <SchoolBadge school={look} />
        </span>
      ))}
    </span>
  );
}

/** 판 밖에 있는 말들: 입학 대기와 수료. 숫자는 글자로도 보이고, 말 모양은 장식이다. */
export function PieceTray({ look, mine, waiting, finished, onPickWaiting }: PieceTrayProps) {
  const owner = mine ? '내 말' : '상대 말';
  return (
    <section
      className={`ub-tray ${mine ? 'ub-tray--mine' : 'ub-tray--theirs'}`}
      aria-label={look.name ? `${owner} · ${look.name}` : owner}
    >
      <div className="ub-tray__group">
        <span className="ub-tray__label">{`입학 대기 ${waiting}`}</span>
        <Pieces look={look} count={waiting} />
        {onPickWaiting && waiting > 0 && (
          <button type="button" className="ub-tray__pick" onClick={onPickWaiting}>
            새 말 올리기
          </button>
        )}
      </div>
      <div className="ub-tray__group">
        <span className="ub-tray__label">{completionLabel(finished)}</span>
        <Pieces look={look} count={finished} finished />
      </div>
    </section>
  );
}
