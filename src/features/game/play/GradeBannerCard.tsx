import { completionLabel } from '@/features/game/grade';
import type { SchoolLook } from '@/features/university/api';
import { SchoolBadge } from '@/features/university/SchoolBadge';
import type { GradeBanner } from './useGradeBanner';
import './play.css';

interface GradeBannerCardProps {
  banner: GradeBanner | null;
  mySeat: number | null;
  /** 들어온 편의 학교. 모르면 심볼 없이 글만 보인다. */
  look: SchoolLook | null | undefined;
}

/** 말이 들어왔을 때 판 위에 뜨는 진급 카드. */
export function GradeBannerCard({ banner, mySeat, look }: GradeBannerCardProps) {
  const senior = banner?.finishedCount === 3;
  const title = banner
    ? `${banner.seat === mySeat ? '' : '상대 '}${completionLabel(banner.finishedCount)}`
    : '';
  const next = banner ? (senior ? '졸업반' : `${banner.finishedCount + 1}학년 진급`) : '';

  return (
    <>
      {/* 늘 있는 live 영역: 글이 채워질 때 스크린리더가 읽는다. */}
      <output className="ub-visually-hidden">{banner && `${title}, ${next}`}</output>
      {banner && (
        <div className="ub-grade" key={banner.key} aria-hidden="true">
          {look && <SchoolBadge school={look} />}
          <div>
            <p className="ub-grade__title">{title}</p>
            <p className={`ub-grade__next${senior ? ' ub-grade__next--senior' : ''}`}>{next}</p>
          </div>
        </div>
      )}
    </>
  );
}
