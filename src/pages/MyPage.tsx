import { useSearchParams } from 'react-router';
import { paths } from '@/app/paths';
import { logout } from '@/features/auth/authApi';
import { WithdrawButton } from '@/features/auth/WithdrawButton';
import { MyGameList } from '@/features/mypage/MyGameList';
import { parsePage } from '@/features/mypage/myPageView';
import { MyProfile } from '@/features/mypage/MyProfile';
import '@/features/mypage/mypage.css';
import { Button, JacketHeader } from '@/shared/ui';

/** 내 정보, 지난 판, 로그아웃, 회원 탈퇴. 쪽 번호는 주소(`?page=`)가 정한다. */
export function MyPage() {
  const [search] = useSearchParams();

  return (
    <>
      <JacketHeader title="마이페이지" back={{ to: paths.lobby, label: '로비' }} />
      <main className="ub-page ub-page--narrow ub-me">
        <title>마이페이지 · 윱놀이</title>
        <MyProfile />
        <MyGameList page={parsePage(search)} />
        {/* 로그아웃하면 라우트 가드가 로그인 화면으로 보낸다. */}
        <Button variant="secondary" fullWidth onClick={() => void logout()}>
          로그아웃
        </Button>
        <WithdrawButton />
      </main>
    </>
  );
}
