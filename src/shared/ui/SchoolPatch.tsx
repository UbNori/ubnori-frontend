import { contrastRatio, isHexColor, readableTextOn } from '@/shared/theme/schoolColor';

const NAVY = '#14213d';
const WHITE = '#ffffff';

interface SchoolPatchProps {
  /** 이 문자열의 첫 글자를 와펜에 얹는다. */
  letter: string;
  /** 학교 대표색(#RRGGBB). 형식이 틀리면 남색을 쓴다. */
  color: string;
  /** home: 학교 색 바탕. pending: 아직 박음질하기 전(학적 심사 중)의 점선 모양. */
  variant?: 'home' | 'pending';
  /** 있으면 이 이름의 그림으로 알리고, 없으면 장식으로 보고 스크린리더에서 감춘다. */
  label?: string;
  className?: string;
}

/** 학교 와펜(과잠의 가슴 장식). 마스코트 그림이 없어도 학교를 알아볼 수 있게 첫 글자를 얹는다. */
export function SchoolPatch({
  letter,
  color,
  variant = 'home',
  label,
  className,
}: SchoolPatchProps) {
  const school = isHexColor(color) ? color : NAVY;
  const style =
    variant === 'home'
      ? { background: school, color: readableTextOn(school) }
      : // 흰 바탕의 큰 글자라 3:1이면 읽힌다. 그보다 밝은 학교 색은 글자만 남색으로 바꾼다.
        { borderColor: school, color: contrastRatio(school, WHITE) >= 3 ? school : NAVY };
  return (
    <span
      className={['ub-patch', `ub-patch--${variant}`, className].filter(Boolean).join(' ')}
      style={style}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {[...letter][0] ?? '?'}
    </span>
  );
}
