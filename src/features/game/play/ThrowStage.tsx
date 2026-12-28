import type { ReactNode } from 'react';
import { YUT_MENTS, YUT_NAMES } from './yut';
import type { ThrowShow } from './useThrowShow';
import './play.css';

interface ThrowStageProps {
  show: ThrowShow | null;
  /** 윷가락이 아직 구르는 중. 결과를 알려 주지 않는다. */
  rolling: boolean;
  mySeat: number | null;
  /** 같은 겹침 층의 맨 위에 그릴 것(진급 배너). */
  children?: ReactNode;
}

const UNUSABLE = '쓸 수 있는 말이 없어요';

/** 윷가락의 평평한 면: 밝은 바탕에 X 무늬. 0번(빽도 가락)은 점이 있다. */
function Flat({ x, marked }: { x: number; marked: boolean }) {
  return (
    <g className="ub-throw__flat">
      <rect className="ub-yut-face ub-yut-outline" x={x} y="8" width="24" height="96" rx="12" />
      <path
        className="ub-yut-mark"
        d={`M${x + 6} 26l12 12m0 -12l-12 12M${x + 6} 74l12 12m0 -12l-12 12`}
      />
      {marked && <circle className="ub-throw__dot" cx={x + 12} cy="56" r="7" />}
    </g>
  );
}

/** 윷가락의 둥근 면: 어두운 바탕에 나뭇결. */
function Round({ x }: { x: number }) {
  return (
    <g className="ub-throw__round">
      <rect className="ub-yut-back ub-yut-outline" x={x} y="8" width="24" height="96" rx="12" />
      <path className="ub-yut-grain" d={`M${x + 12} 22v68`} />
    </g>
  );
}

/** 판 위에 겹쳐 뜨는 윷가락. 굴러가는 동안에는 두 면이 번갈아 보이고, 멈추면 서버 결과의 면과 이름·멘트를 보인다. */
export function ThrowStage({ show, rolling, mySeat, children }: ThrowStageProps) {
  const landed = show !== null && !rolling ? show : null;
  const mine = landed?.seat === mySeat;
  const name = landed ? YUT_NAMES[landed.result] : '';
  const ment = landed ? YUT_MENTS[landed.result] : '';

  return (
    <div className="ub-throw">
      {children}
      {/* 늘 있는 live 영역: 멈춘 뒤에 글이 채워질 때 스크린리더가 읽는다. */}
      <output className="ub-visually-hidden">
        {landed &&
          `${mine ? '내' : '상대'} 결과: ${name}, ${ment}${landed.unusable ? `, ${UNUSABLE}` : ''}`}
      </output>
      {show && (
        <div className="ub-throw__card" key={show.key} aria-hidden="true">
          <svg className="ub-throw__sticks" viewBox="0 0 176 112">
            {show.faces.map((flat, stick) => {
              const x = 8 + stick * 45;
              const marked = stick === 0;
              return (
                <g
                  // 윷가락은 자리가 바뀌지 않는 4개라 번호가 곧 키다.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={stick}
                  className={`ub-throw__stick${rolling ? ' ub-throw__stick--rolling' : ''}`}
                  data-stick={stick}
                  data-face={rolling ? undefined : flat ? 'flat' : 'round'}
                >
                  {(rolling || flat) && <Flat x={x} marked={marked} />}
                  {(rolling || !flat) && <Round x={x} />}
                </g>
              );
            })}
          </svg>
          {/* 구르는 동안에도 이름 줄을 비워 둔 채 두어, 멈출 때 카드 높이가 바뀌지 않는다. */}
          <p className="ub-throw__name">
            {landed ? `${mine ? '' : '상대 · '}${name} · ${ment}` : '\u00a0'}
          </p>
          {landed?.unusable && <p className="ub-throw__note">{UNUSABLE}</p>}
        </div>
      )}
    </div>
  );
}
