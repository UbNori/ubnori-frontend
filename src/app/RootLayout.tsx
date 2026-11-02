import { Outlet } from 'react-router';

/** 모든 화면을 감싸는 틀. 공통 헤더·푸터, 로그인 상태 확인은 해당 이슈에서 여기에 더한다. */
export function RootLayout() {
  return <Outlet />;
}
