import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { AdminMfaGate } from '@/features/admin/AdminMfaGate';
import { VerificationDetailPage } from '@/features/admin/verifications/VerificationDetailPage';
import { VerificationListPage } from '@/features/admin/verifications/VerificationListPage';
import { GamePage } from '@/pages/GamePage';
import { LegalPage } from '@/pages/LegalPage';
import { LandingPage } from '@/pages/LandingPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { LoginPage } from '@/pages/LoginPage';
import { MyPage } from '@/pages/MyPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { RankingPage } from '@/pages/RankingPage';
import { SignupPage } from '@/pages/SignupPage';
import { RootLayout } from './RootLayout';
import type { RouteHandle } from './routeHandle';
import { paths } from './paths';
import { RouteGuard } from './RouteGuard';

/** 자기 과잠 머리를 그리는 화면. */
const ownHeader = { ownHeader: true } satisfies RouteHandle;

/**
 * 화면 구성. 접근 수준별로 RouteGuard로 묶는다(계정 상태에 따른 이동 규칙은 features/auth/access.ts).
 * 관리자 화면은 하위 경로가 늘어날 수 있어 `admin/*`로 둔다.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      // 누구나
      { index: true, element: <LandingPage />, handle: ownHeader },
      { path: 'terms', element: <LegalPage type="TERMS_OF_SERVICE" />, handle: ownHeader },
      { path: 'privacy', element: <LegalPage type="PRIVACY_POLICY" />, handle: ownHeader },
      {
        path: 'document-collection',
        element: <LegalPage type="DOCUMENT_COLLECTION" />,
        handle: ownHeader,
      },
      // 비회원만. 로그인한 사람은 상태에 맞는 화면으로 보낸다.
      {
        element: <RouteGuard access="guest" />,
        children: [
          { path: 'login', element: <LoginPage />, handle: ownHeader },
          { path: 'signup', element: <SignupPage />, handle: ownHeader },
        ],
      },
      // 로그인한 사람 누구나(인증 전 포함). 이미 인증을 마친 사람은 로비로 보낸다.
      {
        element: <RouteGuard access="signedIn" />,
        children: [{ path: 'onboarding', element: <OnboardingPage />, handle: ownHeader }],
      },
      // 학적 인증을 마친 회원만
      {
        element: <RouteGuard access="active" />,
        children: [
          { path: 'lobby', element: <LobbyPage />, handle: ownHeader },
          { path: 'game/:gameId', element: <GamePage />, handle: ownHeader },
          { path: 'ranking', element: <RankingPage />, handle: ownHeader },
          { path: 'me', element: <MyPage />, handle: ownHeader },
        ],
      },
      // 관리자만
      {
        element: <RouteGuard access="admin" />,
        children: [
          // 관리자 레이아웃이 머리를 한 번 그린다(인증 확인 중·오류·등록·코드 입력·목록·상세·404 모두).
          {
            element: <AdminLayout />,
            handle: ownHeader,
            children: [
              // 관리자는 비밀번호 로그인에 더해 인증 앱 코드(2단계 인증)까지 마쳐야 안쪽 화면이 열린다.
              {
                element: <AdminMfaGate />,
                children: [
                  {
                    path: 'admin',
                    children: [
                      { index: true, element: <Navigate to={paths.adminVerifications} replace /> },
                      { path: 'verifications', element: <VerificationListPage /> },
                      { path: 'verifications/:id', element: <VerificationDetailPage /> },
                      // 머리는 관리자 레이아웃이 그리므로 404가 자기 머리를 그리지 않는다.
                      { path: '*', element: <NotFoundPage withHeader={false} /> },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage />, handle: ownHeader },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
