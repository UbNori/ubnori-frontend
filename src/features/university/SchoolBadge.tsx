import { useState } from 'react';
import { env } from '@/shared/config/env';
import { SchoolPatch } from '@/shared/ui';
import type { SchoolLook } from './api';
import './university.css';

interface SchoolBadgeProps {
  school: SchoolLook;
  /** 학교 이름이 옆에 글자로 없는 곳에서 켠다. 그림이 학교 이름으로 읽힌다(끄면 장식). */
  labelled?: boolean;
}

/** 학교 심볼. 심볼이 없거나 못 불러오면 학교 약칭 첫 글자의 와펜으로 대신한다. */
export function SchoolBadge({ school, labelled = false }: SchoolBadgeProps) {
  // 참·거짓이 아니라 실패한 주소를 기억한다. 심볼이 바뀌어 새 주소가 오면 다시 시도한다.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  // 서버가 주는 주소는 API 서버 기준이다. 앞에 붙이지 않으면 프런트 서버로 요청이 간다.
  const src = school.symbolUrl ? `${env.apiBaseUrl}${school.symbolUrl}` : null;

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
