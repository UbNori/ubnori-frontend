import type { SchoolLook } from '@/features/university/api';
import type { PieceInfo } from '../protocol';
import { CaptureStamp } from './CaptureStamp';
import { BOARD_SIZE, describeNode, LINKS, NODES, nodeAt, type NodeKind } from './nodes';
import { PieceMarker } from './PieceMarker';
import { PieceTray } from './PieceTray';
import { layoutSide } from './stacks';
import type { MovingPiece } from './useMoveReplay';
import './board.css';

/** 학교 정보가 아직 없을 때(내 학교를 모를 때 등)의 모양: 남색 와펜. */
const NEUTRAL_LOOK: SchoolLook = {
  name: '',
  shortName: '',
  primaryColor: '#14213d',
  symbolUrl: null,
};

const NODE_RADIUS: Record<NodeKind, number> = {
  start: 20,
  corner: 16,
  room: 20,
  diagonal: 9,
  edge: 9,
};

interface BoardViewProps {
  /** 자리별 말 4개(서버가 준 그대로). 스냅샷 전에는 빈 배열. */
  sides: PieceInfo[][];
  /** 내 자리. 모르면 null. */
  mySeat: number | null;
  /** 자리별 학교 모양. 위치가 자리 번호다. 없으면 남색 와펜. */
  looks: (SchoolLook | null | undefined)[];
  /**
   * 눌러서 고를 수 있는 말. 내 편 묶음의 대표 번호(가장 작은 번호)나 내 대기 말 중 가장 작은 번호가 `pieceIds`에 있으면
   * 눌리고 `onPick`에 그 번호를 준다. 상대 말은 눌리지 않는다.
   */
  pick?: { pieceIds: ReadonlySet<number>; onPick(pieceId: number): void };
  /** 칸을 건너는 중인 말. `sides`에서는 빠져 있다. 누를 수 없다. */
  moving?: MovingPiece | null;
  /**
   * 잠깐 보이는 휴학 도장: `seat` 편의 말 `count`개가 `node` 칸에서 잡혔다. 없을 때는 null이고,
   * 도장이 뜰 일이 없는 판(끝난 판)이면 주지 않는다(알림 영역도 두지 않는다).
   */
  stamp?: { key: number; seat: number; count: number; node: number } | null;
}

/**
 * 윷판. 서버가 준 말 상태를 그리기만 한다(잡기·업기는 서버가 이미 칸 번호에 반영해 보낸다).
 * 위에 상대 대기석, 가운데 판, 아래에 내 대기석.
 */
export function BoardView({ sides, mySeat, looks, pick, moving, stamp }: BoardViewProps) {
  const seats = sides.map((_, seat) => seat);
  // 상대 쪽을 먼저(위에) 놓는다. 대기석 순서도 이 순서를 따른다.
  const ordered = [
    ...seats.filter((seat) => seat !== mySeat),
    ...seats.filter((seat) => seat === mySeat),
  ];
  const layouts = new Map(ordered.map((seat) => [seat, layoutSide(sides[seat])]));
  const lookOf = (seat: number) => looks[seat] ?? NEUTRAL_LOOK;
  const movingNode = moving ? nodeAt(moving.node) : null;
  const stampNode = stamp ? nodeAt(stamp.node) : null;

  const trays = (wantMine: boolean) =>
    ordered
      .filter((seat) => (seat === mySeat) === wantMine)
      .map((seat) => {
        const layout = layouts.get(seat);
        const mine = seat === mySeat;
        const waitingId = layout?.waiting[0];
        const pickWaiting =
          mine && pick && waitingId !== undefined && pick.pieceIds.has(waitingId)
            ? () => pick.onPick(waitingId)
            : undefined;
        return (
          <PieceTray
            key={seat}
            look={lookOf(seat)}
            mine={mine}
            waiting={layout?.waiting.length ?? 0}
            finished={layout?.finished.length ?? 0}
            onPickWaiting={pickWaiting}
          />
        );
      });

  return (
    // 판 전체를 하나의 묶음으로 알린다. 안의 대기석과 말 묶음이 각자 이름표를 가진다.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <div className="ub-board" role="group" aria-label="말판">
      {trays(false)}
      <svg
        className="ub-board__svg"
        viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          className="ub-board__wood"
          x="4"
          y="4"
          width={BOARD_SIZE - 8}
          height={BOARD_SIZE - 8}
          rx="24"
        />
        {LINKS.map(([a, b]) => (
          <line
            key={`${a}-${b}`}
            className="ub-board__line"
            data-link={`${a}-${b}`}
            x1={NODES[a].x}
            y1={NODES[a].y}
            x2={NODES[b].x}
            y2={NODES[b].y}
          />
        ))}
        {NODES.map((node) => (
          <circle
            key={node.id}
            className={`ub-board__node ub-board__node--${node.kind}`}
            data-node={node.id}
            cx={node.x}
            cy={node.y}
            r={NODE_RADIUS[node.kind]}
          />
        ))}
        <text className="ub-board__label" x={NODES[0].x} y={NODES[0].y}>
          출발
        </text>
        {ordered.flatMap((seat) =>
          (layouts.get(seat)?.stacks ?? []).flatMap((stack) => {
            const node = nodeAt(stack.node);
            if (!node) {
              return [];
            }
            const mine = seat === mySeat;
            const representative = stack.pieceIds[0];
            const pickable = mine && pick !== undefined && pick.pieceIds.has(representative);
            const label = `${mine ? '내 말' : '상대 말'} ${stack.pieceIds.length}개, ${describeNode(stack.node)}`;
            return [
              <PieceMarker
                key={`${seat}-${stack.node}`}
                x={node.x}
                y={node.y}
                count={stack.pieceIds.length}
                look={lookOf(seat)}
                mine={mine}
                label={pickable ? `${label}, 눌러서 움직이기` : label}
                onPick={pickable ? () => pick.onPick(representative) : undefined}
                covered={stack.node === stamp?.node}
              />,
            ];
          }),
        )}
        {/* 맨 뒤에 그려 다른 말 위를 지나간다. key가 이동 한 번 동안 같아서 칸 사이가 이어진다. */}
        {moving && movingNode && (
          <PieceMarker
            key={moving.key}
            x={movingNode.x}
            y={movingNode.y}
            count={moving.pieceIds.length}
            look={lookOf(moving.seat)}
            mine={moving.seat === mySeat}
            label={`${moving.seat === mySeat ? '내 말' : '상대 말'} ${moving.pieceIds.length}개, 이동 중`}
            moving
          />
        )}
        {stamp && stampNode && (
          <CaptureStamp
            key={stamp.key}
            x={stampNode.x}
            y={stampNode.y}
            count={stamp.count}
            look={lookOf(stamp.seat)}
            mine={stamp.seat === mySeat}
          />
        )}
      </svg>
      {/* 도장이 뜨기 전부터 있는 live 영역: 글이 채워질 때 스크린리더가 읽는다. */}
      {stamp !== undefined && (
        <output className="ub-visually-hidden">
          {stamp && `${stamp.seat === mySeat ? '내 말' : '상대 말'} ${stamp.count}개 휴학`}
        </output>
      )}
      {trays(true)}
    </div>
  );
}
