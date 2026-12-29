import { paths } from '@/app/paths';
import { ButtonLink } from '@/shared/ui';
import { ErrorScreen } from './ErrorScreen';

/**
 * 없는 주소의 안내.
 *
 * @param withHeader 자기 머리를 그릴지. 관리자 경로 아래에서는 `AdminLayout`이 관리자 머리를 그리므로 그릴 필요가 없다.
 */
export function NotFoundPage({ withHeader = true }: { withHeader?: boolean }) {
  return (
    <ErrorScreen
      pageTitle="페이지를 찾을 수 없습니다"
      heading="판 밖으로 나갔어요"
      message="페이지를 찾을 수 없어요. 주소가 바뀌었거나 없는 페이지예요."
      withHeader={withHeader}
    >
      <ButtonLink to={paths.home}>처음으로 돌아가기</ButtonLink>
    </ErrorScreen>
  );
}
