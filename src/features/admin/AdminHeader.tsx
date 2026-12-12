import { Link, NavLink } from 'react-router';
import { paths } from '@/app/paths';
import whiteLogo from '@/assets/brand/ubnori-wordmark-white.svg';
import './adminShell.css';

/**
 * 관리자 화면의 머리: 남색 바탕에 첫 화면으로 가는 로고와 "관리자" 글자, 아래에 금색 선. 업무 화면이라 과잠 줄무늬와
 * 와펜은 쓰지 않는다. 화면 제목(h1)은 머리가 아니라 각 화면 본문에 있다.
 */
export function AdminHeader() {
  return (
    <header className="adm-header">
      <div className="adm-header__inner">
        <Link to={paths.home} aria-label="윱놀이 홈" className="adm-header__home">
          <img src={whiteLogo} alt="" className="adm-header__logo" />
        </Link>
        <span className="adm-header__label">관리자</span>
        <nav aria-label="관리자 메뉴" className="adm-header__nav">
          <NavLink to={paths.adminVerifications} className="adm-header__link">
            학적 심사
          </NavLink>
          <NavLink to={paths.adminReports} className="adm-header__link">
            신고
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
