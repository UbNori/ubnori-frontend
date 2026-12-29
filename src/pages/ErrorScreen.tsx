import type { ReactNode } from 'react';
import { JacketHeader } from '@/shared/ui';
import './notFound.css';

interface ErrorScreenProps {
  /** 브라우저 탭 제목의 앞부분. */
  pageTitle: string;
  heading: string;
  message: string;
  /** 자기 머리를 그릴지. 바깥이 이미 머리를 그렸으면 false. */
  withHeader?: boolean;
  /** 다음에 할 수 있는 일(버튼·링크). */
  children: ReactNode;
}

/** 더 갈 수 없는 화면의 공통 틀: 흩어진 윷가락, 무슨 일인지, 다음에 할 일. */
export function ErrorScreen({
  pageTitle,
  heading,
  message,
  withHeader = true,
  children,
}: ErrorScreenProps) {
  return (
    <>
      {withHeader && <JacketHeader />}
      <main className="ub-page ub-page--narrow not-found">
        <title>{`${pageTitle} · 윱놀이`}</title>
        <svg className="not-found__art" viewBox="0 0 170 110" aria-hidden="true">
          <g transform="rotate(-16 70 50)">
            <rect className="ub-yut-back" x="10" y="38" width="120" height="26" rx="13" />
          </g>
          <g transform="rotate(22 100 70)">
            <rect
              className="ub-yut-face ub-yut-outline"
              x="40"
              y="58"
              width="120"
              height="26"
              rx="13"
            />
            <path className="ub-yut-mark" d="M70 63l16 16M86 63l-16 16" />
          </g>
        </svg>
        <h1>{heading}</h1>
        <p className="not-found__text">{message}</p>
        {children}
      </main>
    </>
  );
}
