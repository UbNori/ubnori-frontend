import { paths } from '@/app/paths';
import { ButtonLink, JacketHeader } from '@/shared/ui';
import './notFound.css';

/**
 * 없는 주소의 안내.
 *
 * @param withHeader 자기 머리를 그릴지. 관리자 경로 아래에서는 `AdminLayout`이 관리자 머리를 그리므로 그릴 필요가 없다.
 */
export function NotFoundPage({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <>
      {withHeader && <JacketHeader />}
      <main className="ub-page ub-page--narrow not-found">
        <title>페이지를 찾을 수 없습니다 · 윱놀이</title>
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
        <h1>판 밖으로 나갔어요</h1>
        <p className="not-found__text">
          페이지를 찾을 수 없어요. 주소가 바뀌었거나 없는 페이지예요.
        </p>
        <ButtonLink to={paths.home}>처음으로 돌아가기</ButtonLink>
      </main>
    </>
  );
}
