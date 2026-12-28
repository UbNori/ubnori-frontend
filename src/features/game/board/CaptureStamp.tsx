import type { SchoolLook } from '@/features/university/api';
import { PieceMarker } from './PieceMarker';
import './board.css';

/** 도장 고리의 반지름(그림 단위). 가장자리 칸(여백 30)에서도 고리 선까지 판 안에 든다. */
const STAMP_RADIUS = 28;

interface CaptureStampProps {
  x: number;
  y: number;
  /** 함께 잡힌 말의 수. */
  count: number;
  /** 잡힌 편의 학교. */
  look: SchoolLook;
  /** 잡힌 말이 내 말인지. */
  mine: boolean;
}

/** 잡힌 칸에 잠깐 찍히는 도장: 잡힌 말(흐리게) 위에 붉은 `휴학`. 그 칸의 잡은 말은 판이 숨긴다. 그림일 뿐이고 알림 글은 판이 따로 읽어 준다. */
export function CaptureStamp({ x, y, count, look, mine }: CaptureStampProps) {
  return (
    // 자리(`transform` 속성)와 찍히는 움직임(CSS)이 서로 덮지 않게 안쪽 묶음에 움직임을 건다.
    <g className="ub-stamp" aria-hidden="true" transform={`translate(${x} ${y})`}>
      {/* 흐린 말 사이로 칸 그림이 비쳐 색이 섞이지 않게 까는 바탕. */}
      <circle className="ub-stamp__cover" r={STAMP_RADIUS - 4} />
      <g className="ub-stamp__ghost">
        <PieceMarker x={0} y={0} count={1} look={look} mine={mine} label="" />
      </g>
      <g className="ub-stamp__ink">
        <circle className="ub-stamp__ring" r={STAMP_RADIUS} />
        <g transform="rotate(-15)">
          <rect className="ub-stamp__band" x="-26" y="-11" width="52" height="22" rx="4" />
          <text className="ub-stamp__text">휴학</text>
        </g>
        {/* 업혀 있던 수. 가장자리 칸에서도 판 안에 드는 자리다. */}
        {count >= 2 && (
          <g transform="translate(19 -19)">
            <circle className="ub-piece__count-bg" r="10" />
            <text className="ub-piece__count">{count}</text>
          </g>
        )}
      </g>
    </g>
  );
}
