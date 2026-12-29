import { paths } from '@/app/paths';
import { Button } from '@/shared/ui';
import { ErrorScreen } from './ErrorScreen';

/**
 * 화면을 그리다 오류가 났다(라우트의 `errorElement`). 오류 내용은 보이지 않는다.
 * "처음으로"는 라우터 링크가 아니라 보통 링크다: 앱을 새로 열어야 깨진 상태가 남지 않는다.
 */
export function CrashPage({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <ErrorScreen
      pageTitle="문제가 생겼어요"
      heading="문제가 생겼어요"
      message="화면을 보여 주다가 오류가 났어요. 다시 불러와 주세요."
      withHeader={withHeader}
    >
      <Button onClick={() => window.location.reload()}>다시 불러오기</Button>
      <a className="ub-btn ub-btn--secondary" href={paths.home}>
        처음으로
      </a>
    </ErrorScreen>
  );
}
