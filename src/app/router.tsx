import { createBrowserRouter, type RouteObject } from 'react-router';
import { AdminPage } from '@/pages/AdminPage';
import { GamePage } from '@/pages/GamePage';
import { LandingPage } from '@/pages/LandingPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { LoginPage } from '@/pages/LoginPage';
import { MyPage } from '@/pages/MyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { RankingPage } from '@/pages/RankingPage';
import { SignupPage } from '@/pages/SignupPage';
import { RootLayout } from './RootLayout';

/**
 * 화면 구성. 로그인 상태에 따른 접근 제한(비회원 / 인증 전 / 인증 완료 / 관리자)은 라우트 가드 이슈에서 이 구조 위에 더한다.
 * 관리자 화면은 하위 경로가 늘어날 수 있어 `admin/*`로 둔다.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'signup', element: <SignupPage /> },
      { path: 'onboarding', element: <OnboardingPage /> },
      { path: 'lobby', element: <LobbyPage /> },
      { path: 'game/:gameId', element: <GamePage /> },
      { path: 'ranking', element: <RankingPage /> },
      { path: 'me', element: <MyPage /> },
      { path: 'admin/*', element: <AdminPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
