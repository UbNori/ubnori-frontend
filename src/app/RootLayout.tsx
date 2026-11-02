import { Link, Outlet } from 'react-router';
import logo from '@/assets/brand/ubnori-wordmark.svg';
import { ToastProvider } from '@/shared/ui';
import { paths } from './paths';
import { SessionNotices } from './SessionNotices';

/** 모든 화면을 감싸는 틀: 공통 헤더와 토스트. 로그인 상태에 따른 헤더 메뉴는 해당 이슈에서 더한다. */
export function RootLayout() {
  return (
    <ToastProvider>
      <SessionNotices />
      <header className="ub-header">
        <div className="ub-header__inner">
          <Link to={paths.home} aria-label="윱놀이 홈">
            <img src={logo} alt="" className="ub-header__logo" />
          </Link>
        </div>
      </header>
      <Outlet />
    </ToastProvider>
  );
}
