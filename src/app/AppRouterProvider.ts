/**
 * 앱과 라우트 테스트가 함께 쓰는 Provider. `react-router/dom`의 것이어야 `navigate`의 `flushSync`가 동작한다
 * (회원 탈퇴가 화면을 먼저 옮기고 로그인 상태를 지우는 데 필요하다).
 */
export { RouterProvider as AppRouterProvider } from 'react-router/dom';
