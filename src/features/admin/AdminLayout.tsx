import { Outlet } from 'react-router';
import { AdminHeader } from './AdminHeader';

/** 관리자 라우트 묶음의 틀. 인증 확인 중·오류·등록·코드 입력·목록·상세·404 어디서나 같은 머리가 먼저 나온다. */
export function AdminLayout() {
  return (
    <>
      <AdminHeader />
      <Outlet />
    </>
  );
}
