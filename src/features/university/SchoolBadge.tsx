import { useState } from 'react';
import { readableTextOn } from '@/shared/theme/schoolColor';
import type { University } from './api';
import './university.css';

/**
 * 학교 마스코트 이미지. 마스코트가 없거나 이미지를 못 불러오면 학교 컬러 위에 학교 약칭을 얹은 원으로 대신한다
 * (이미지 파일은 아직 모두 올라와 있지 않다).
 */
export function SchoolBadge({ school }: { school: University }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = school.mascot?.imageUrl;

  if (imageUrl && !failed) {
    return (
      <img
        className="ub-school-badge"
        src={imageUrl}
        alt={`${school.name} 마스코트 ${school.mascot?.name ?? ''}`.trim()}
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span
      className="ub-school-badge ub-school-badge--fallback"
      style={{ background: school.primaryColor, color: readableTextOn(school.primaryColor) }}
      aria-hidden="true"
    >
      {[...school.shortName][0]}
    </span>
  );
}
