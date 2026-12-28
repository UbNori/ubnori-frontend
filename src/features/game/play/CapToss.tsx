import type { CSSProperties } from 'react';
import { isHexColor } from '@/shared/theme/schoolColor';
import './play.css';

/**
 * 학사모마다 [가로 자리(%), 옆으로 흐르는 거리(px), 솟는 높이(vh), 도는 각(deg), 늦춤(s)].
 * 난수 없이 정해 두어 언제 봐도 화면에 고르게 퍼진다.
 */
const CAPS: readonly (readonly [number, number, number, number, number])[] = [
  [4, 30, 62, 200, 0.1],
  [11, -10, 80, -340, 0.25],
  [18, 40, 70, 420, 0],
  [25, -30, 90, -180, 0.15],
  [32, 10, 58, 300, 0.35],
  [39, -40, 76, -420, 0.05],
  [46, 20, 88, 180, 0.3],
  [52, -20, 66, -300, 0],
  [59, 40, 82, 360, 0.2],
  [66, -10, 60, -200, 0.4],
  [73, 30, 92, 540, 0.1],
  [79, -40, 72, -360, 0.3],
  [85, 10, 84, 240, 0.05],
  [90, -30, 64, -240, 0.2],
];

/** 졸업하면 화면 아래에서 솟았다가 떨어지는 학사모. 장식일 뿐이라 누름을 막지 않고 읽지 않는다. */
export function CapToss({ color }: { color: string | null | undefined }) {
  const tassel = color && isHexColor(color) ? color : 'var(--color-gold)';
  return (
    <div className="ub-caps" aria-hidden="true" style={{ '--tassel': tassel } as CSSProperties}>
      {CAPS.map(([x, drift, rise, spin, delay]) => (
        <span
          key={x}
          className="ub-caps__cap"
          style={
            {
              '--x': `${x}%`,
              '--drift': `${drift}px`,
              '--rise': `${rise}vh`,
              '--spin': `${spin}deg`,
              '--delay': `${delay}s`,
            } as CSSProperties
          }
        >
          <svg viewBox="0 0 48 36" focusable="false">
            <path className="ub-caps__crown" d="M12 16v9c0 3.5 5 6 12 6s12-2.5 12-6v-9z" />
            <path className="ub-caps__board" d="M24 3 46 13 24 23 2 13z" />
            <path className="ub-caps__cord-edge" d="M24 13 40 17v10" />
            <path className="ub-caps__cord" d="M24 13 40 17v10" />
            <circle className="ub-caps__knot" cx="24" cy="13" r="2.5" />
            <path className="ub-caps__knot" d="M37 26h6l1 8h-8z" />
          </svg>
        </span>
      ))}
    </div>
  );
}
