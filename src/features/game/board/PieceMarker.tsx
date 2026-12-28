import { useState } from 'react';
import type { SchoolLook } from '@/features/university/api';
import { env } from '@/shared/config/env';
import { isHexColor, readableTextOn } from '@/shared/theme/schoolColor';
import './board.css';

/** 말의 반지름(그림 단위). 칸 사이가 57보다 넓어서 이웃한 칸의 말과 겹치지 않는다. */
export const PIECE_RADIUS = 24;
const FACE_RADIUS = 20;
/** 눌리는 영역의 반지름. 칸 사이(약 57.8)보다 작아서 이웃 칸의 눌림과 겹치지 않는다. */
const HIT_RADIUS = 28;
/** 심볼 그림을 놓는 정사각형의 한 변. 모서리(대각선 절반 약 21)까지 고리 안쪽 선(22) 안에 들어간다. 원으로 자르면 심볼이 잘리므로 통째로 놓는다. */
const SYMBOL_SIZE = 30;
const NAVY = '#14213d';

interface PieceMarkerProps {
  x: number;
  y: number;
  /** 이 칸에 업힌 같은 편 말의 수. 2 이상이면 숫자를 보인다. */
  count: number;
  look: SchoolLook;
  /** 내 말(금색 실선 고리) 또는 상대 말(남색 점선 고리). 색만으로 구분하지 않는다. */
  mine: boolean;
  /** 스크린리더가 읽는 이름(어느 칸에 누구 말이 몇 개). */
  label: string;
  /** 있으면 이 말을 눌러 고를 수 있다(버튼이 된다). 없으면 그림이다. */
  onPick?: () => void;
  /** 칸 사이를 건너는 중인 말. 위치가 바뀌면 `board.css`의 전환이 걸린다. */
  moving?: boolean;
  /** 위에 다른 그림(휴학 도장)이 얹힌 말. 보이지 않을 뿐 눌리고 읽힌다. */
  covered?: boolean;
}

/** 판 위의 말(업힌 묶음) 하나. 학교 심볼, 없거나 못 불러오면 학교 색 와펜. */
export function PieceMarker({
  x,
  y,
  count,
  look,
  mine,
  label,
  onPick,
  moving = false,
  covered = false,
}: PieceMarkerProps) {
  // 참·거짓이 아니라 실패한 주소를 기억한다. 심볼이 바뀌어 새 주소가 오면 다시 시도한다.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = look.symbolUrl ? `${env.apiBaseUrl}${look.symbolUrl}` : null;
  const school = isHexColor(look.primaryColor) ? look.primaryColor : NAVY;

  return (
    <g
      className={`ub-piece ${mine ? 'ub-piece--mine' : 'ub-piece--theirs'}${onPick ? ' ub-piece--pickable' : ''}${moving ? ' ub-piece--moving' : ''}${covered ? ' ub-piece--covered' : ''}`}
      // CSS 전환은 `transform` 속성에는 걸리지 않아서, 움직이는 말은 스타일로 자리를 준다.
      transform={moving ? undefined : `translate(${x} ${y})`}
      style={moving ? { transform: `translate(${x}px, ${y}px)` } : undefined}
      // SVG의 <g>에는 대응하는 HTML 태그가 없어서 role로 하나의 그림(또는 눌리는 버튼)으로 알린다.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={onPick ? 'button' : 'img'}
      aria-label={label}
      tabIndex={onPick ? 0 : undefined}
      onClick={onPick}
      onKeyDown={
        onPick
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onPick();
              }
            }
          : undefined
      }
    >
      <circle className="ub-piece__ring" r={PIECE_RADIUS} />
      {src && src !== failedSrc ? (
        <image
          href={src}
          x={-SYMBOL_SIZE / 2}
          y={-SYMBOL_SIZE / 2}
          width={SYMBOL_SIZE}
          height={SYMBOL_SIZE}
          preserveAspectRatio="xMidYMid meet"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <>
          <circle className="ub-piece__face" r={FACE_RADIUS} style={{ fill: school }} />
          <text className="ub-piece__letter" style={{ fill: readableTextOn(school) }}>
            {[...look.shortName][0] ?? '?'}
          </text>
        </>
      )}
      {count >= 2 && (
        <g transform="translate(17 -17)">
          <circle className="ub-piece__count-bg" r="10" />
          <text className="ub-piece__count">{count}</text>
        </g>
      )}
      {onPick && <circle className="ub-piece__hit" r={HIT_RADIUS} />}
    </g>
  );
}
