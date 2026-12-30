import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SkeletonBar, SkeletonCircle, SkeletonStatus, SkeletonText } from '.';

describe('Skeleton', () => {
  it('SkeletonStatus는 상태로 알리고 조각은 스크린리더에 숨긴다', () => {
    const { container } = render(
      <SkeletonStatus label="목록을 불러오는 중">
        <SkeletonBar width="50%" />
        <SkeletonCircle size="2rem" />
      </SkeletonStatus>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('목록을 불러오는 중');
    const pieces = container.querySelectorAll('.ub-skeleton');
    expect(pieces).toHaveLength(2);
    pieces.forEach((piece) => expect(piece).toHaveAttribute('aria-hidden', 'true'));
  });

  it('label이 없으면 "불러오는 중"이다', () => {
    render(<SkeletonStatus>{null}</SkeletonStatus>);
    expect(screen.getByRole('status')).toHaveTextContent('불러오는 중');
  });

  it('SkeletonText는 문장을 남기고 막대 하나를 낸다', () => {
    const { container } = render(<SkeletonText />);
    expect(screen.getByText('불러오는 중이에요')).toHaveClass('ub-visually-hidden');
    expect(container.querySelectorAll('.ub-skeleton--bar.ub-skeleton--text')).toHaveLength(1);
  });
});
