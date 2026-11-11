import { logout } from '@/features/auth/authApi';
import { Button } from '@/shared/ui';

/** 다른 계정으로 들어가거나 그만둘 수 있게 한다. 로그아웃하면 라우트 가드가 로그인 화면으로 보낸다. */
export function LogoutButton() {
  return (
    <Button variant="secondary" fullWidth onClick={() => void logout()}>
      로그아웃
    </Button>
  );
}
