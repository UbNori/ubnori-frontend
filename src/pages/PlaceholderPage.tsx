import type { ReactNode } from 'react';

interface PlaceholderPageProps {
  title: string;
  children?: ReactNode;
}

/** 아직 만들지 않은 화면의 자리표시. 각 화면을 구현하는 이슈에서 이 컴포넌트를 실제 화면으로 바꾼다. */
export function PlaceholderPage({ title, children }: PlaceholderPageProps) {
  return (
    <main className="ub-page">
      <title>{`${title} · 윱놀이`}</title>
      <h1>{title}</h1>
      <p>준비 중인 화면입니다.</p>
      {children}
    </main>
  );
}
