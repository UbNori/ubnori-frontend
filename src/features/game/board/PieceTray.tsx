import { SchoolBadge } from '@/features/university/SchoolBadge';
import type { SchoolLook } from '@/features/university/api';
import './board.css';

interface PieceTrayProps {
  look: SchoolLook;
  /** 내 대기석(금색 실선)인지 상대 대기석(남색 점선)인지. */
  mine: boolean;
  /** 입학 대기 중인 말의 수(아직 오르지 않았거나 잡혀서 돌아온 말). */
  waiting: number;
  /** 졸업(날기)한 말의 수. */
  finished: number;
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

/** 판 밖에 있는 말들: 입학 대기와 졸업. 숫자는 글자로도 보이고, 말 모양은 장식이다. */
export function PieceTray({ look, mine, waiting, finished }: PieceTrayProps) {
  const owner = mine ? '내 말' : '상대 말';
  return (
    <section
      className={`ub-tray ${mine ? 'ub-tray--mine' : 'ub-tray--theirs'}`}
      aria-label={look.name ? `${owner} · ${look.name}` : owner}
    >
      <div className="ub-tray__group">
        <span className="ub-tray__label">{`입학 대기 ${waiting}`}</span>
        <Pieces look={look} count={waiting} />
      </div>
      <div className="ub-tray__group">
        <span className="ub-tray__label">{`졸업 ${finished}`}</span>
        <Pieces look={look} count={finished} finished />
      </div>
    </section>
  );
}
