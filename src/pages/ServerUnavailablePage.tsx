import { Button } from '@/shared/ui';
import { ErrorScreen } from './ErrorScreen';

/**
 * 앱을 열 때 서버에 못 닿았다. 로그인한 사람을 비회원으로 여겨 로그인 화면으로 보내지 않고 알린다.
 * 다시 시도는 지금 주소를 다시 연다: 서버가 돌아왔으면 가려던 화면이 그대로 열린다.
 */
export function ServerUnavailablePage({
  maintenance,
  withHeader = true,
}: {
  maintenance: boolean;
  withHeader?: boolean;
}) {
  const heading = maintenance ? '지금 점검 중이에요' : '서버에 연결할 수 없어요';
  return (
    <ErrorScreen
      pageTitle={heading}
      heading={heading}
      message={
        maintenance
          ? '점검이 끝나면 다시 쓸 수 있어요. 잠시 후 다시 시도해 주세요.'
          : '인터넷 연결을 확인하고, 잠시 후 다시 시도해 주세요.'
      }
      withHeader={withHeader}
    >
      <Button onClick={() => window.location.reload()}>다시 시도</Button>
    </ErrorScreen>
  );
}
