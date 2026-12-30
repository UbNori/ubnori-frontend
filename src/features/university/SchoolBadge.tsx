import { useState } from 'react';
import { SchoolPatch } from '@/shared/ui';
import type { SchoolLook } from './api';
import { symbolSrc } from './symbolSrc';
import './university.css';

interface SchoolBadgeProps {
  school: SchoolLook;
  /** 학교 이름이 옆에 글자로 없는 곳에서 켠다. 그림이 학교 이름으로 읽힌다(끄면 장식). */
  labelled?: boolean;
}

/** 학교 교표. 교표를 끄거나 없거나 못 불러오면 학교 약칭 첫 글자의 와펜으로 대신한다. */
export function SchoolBadge({ school, labelled = false }: SchoolBadgeProps) {
  // 참·거짓이 아니라 실패한 주소를 기억한다. 심볼이 바뀌어 새 주소가 오면 다시 시도한다.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = symbolSrc(school.symbolUrl);

  if (src && src !== failedSrc) {
    return (
      <img
        className="ub-school-badge ub-school-badge--symbol"
        src={src}
        alt={labelled ? school.name : ''}
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <SchoolPatch
      letter={school.shortName}
      color={school.primaryColor}
      label={labelled ? school.name : undefined}
      className="ub-school-badge"
    />
  );
}
