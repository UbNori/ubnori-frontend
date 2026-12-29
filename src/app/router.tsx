import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { AdminMfaGate } from '@/features/admin/AdminMfaGate';
import { ReportDetailPage } from '@/features/admin/reports/ReportDetailPage';
import { ReportListPage } from '@/features/admin/reports/ReportListPage';
import { VerificationDetailPage } from '@/features/admin/verifications/VerificationDetailPage';
import { VerificationListPage } from '@/features/admin/verifications/VerificationListPage';
import { AcademicStatusPage } from '@/pages/AcademicStatusPage';
import { CrashPage } from '@/pages/CrashPage';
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
import { paths } from './paths';
import { RouteGuard } from './RouteGuard';

/**
 * 화면 구성. 접근 수준별로 RouteGuard로 묶는다(계정 상태에 따른 이동 규칙은 features/auth/access.ts).
 * 관리자 화면은 하위 경로가 늘어날 수 있어 `admin/*`로 둔다.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    // 어느 화면에서 난 오류든 받는다(라이브러리의 영어 기본 화면 대신).
    errorElement: <CrashPage />,
    children: [
      // 누구나
      { index: true, element: <LandingPage /> },
      { path: 'terms', element: <LegalPage type="TERMS_OF_SERVICE" /> },
      { path: 'privacy', element: <LegalPage type="PRIVACY_POLICY" /> },
      {
        path: 'document-collection',
        element: <LegalPage type="DOCUMENT_COLLECTION" />,
      },
      // 비회원만. 로그인한 사람은 상태에 맞는 화면으로 보낸다.
      {
        element: <RouteGuard access="guest" />,
        children: [
          { path: 'login', element: <LoginPage /> },
          { path: 'signup', element: <SignupPage /> },
        ],
      },
      // 로그인한 사람 누구나(인증 전 포함). 이미 인증을 마친 사람은 로비로 보낸다.
      {
        element: <RouteGuard access="signedIn" />,
        children: [{ path: 'onboarding', element: <OnboardingPage /> }],
      },
      // 학적 인증을 마친 회원만
      {
        element: <RouteGuard access="active" />,
        children: [
          { path: 'lobby', element: <LobbyPage /> },
          { path: 'game/:gameId', element: <GamePage /> },
          { path: 'ranking', element: <RankingPage /> },
          { path: 'me', element: <MyPage /> },
          { path: 'me/academic-status', element: <AcademicStatusPage /> },
        ],
      },
      // 관리자만
      {
        element: <RouteGuard access="admin" />,
        children: [
          // 관리자 레이아웃이 머리를 한 번 그린다(인증 확인 중·오류·등록·코드 입력·목록·상세·404 모두).
          {
            element: <AdminLayout />,
            children: [
              // 관리자는 비밀번호 로그인에 더해 인증 앱 코드(2단계 인증)까지 마쳐야 안쪽 화면이 열린다.
              {
                element: <AdminMfaGate />,
                // 2단계 인증 화면과 안쪽 화면의 오류를 받는다. 관리자 머리는 남기고 그 아래에 그린다.
                errorElement: <CrashPage withHeader={false} />,
                children: [
                  {
                    path: 'admin',
                    children: [
                      { index: true, element: <Navigate to={paths.adminVerifications} replace /> },
                      { path: 'verifications', element: <VerificationListPage /> },
                      { path: 'verifications/:id', element: <VerificationDetailPage /> },
                      { path: 'reports', element: <ReportListPage /> },
                      { path: 'reports/:id', element: <ReportDetailPage /> },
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
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export const createAppRouter = () => createBrowserRouter(routes);
