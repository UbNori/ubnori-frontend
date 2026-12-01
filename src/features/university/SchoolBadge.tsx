import { useState } from 'react';
import { SchoolPatch } from '@/shared/ui';
import type { University } from './api';
import './university.css';

/**
 * 학교 마스코트 이미지. 마스코트가 없거나 이미지를 못 불러오면 학교 약칭 첫 글자의 와펜으로 대신한다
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
    <SchoolPatch
      letter={school.shortName}
      color={school.primaryColor}
      className="ub-school-badge"
    />
  );
}
