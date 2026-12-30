import type { ReactNode } from 'react';

/** 내용 모양의 회색 자리. 눈으로만 보는 것이라 스크린리더에는 숨기고, 알림 문구는 따로 둔다. */
export function SkeletonBar({
  width = '100%',
  size = 'md',
}: {
  width?: string;
  /** `text`는 글자 한 줄과 같은 높이를 차지한다. */
  size?: 'md' | 'lg' | 'text';
}) {
  return (
    <span
      className={`ub-skeleton ub-skeleton--bar ub-skeleton--${size}`}
      style={{ width }}
      aria-hidden="true"
    />
  );
}

export function SkeletonCircle({ size }: { size: string }) {
  return (
    <span
      className="ub-skeleton ub-skeleton--circle"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

/** 글자 한 줄 자리. 기존 문단 안에 넣는다. */
export function SkeletonText({
  label = '불러오는 중이에요',
  width = '10rem',
}: {
  label?: string;
  width?: string;
}) {
  return (
    <>
      <span className="ub-visually-hidden">{label}</span>
      <SkeletonBar width={width} size="text" />
    </>
  );
}

/** 구역 하나를 기다리는 동안: 상태로 알리고, 안에 조각으로 배치를 그린다. */
export function SkeletonStatus({
  label = '불러오는 중',
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    // <output>은 글자 흐름만 담을 수 있어, 카드 배치를 담는 이곳은 div에 역할을 준다.
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
    <div role="status" className={className}>
      <span className="ub-visually-hidden">{label}</span>
      {children}
    </div>
  );
}
