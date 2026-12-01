import { paths } from '@/app/paths';
import { homePathFor } from '@/features/auth/access';
import { useAuth } from '@/features/auth/authContext';
import sticksLockup from '@/assets/brand/ubnori-sticks-lockup.svg';
import { ButtonLink } from '@/shared/ui';

function Actions() {
  const { status, auth } = useAuth();

  // 로그인 상태를 확인하는 동안은 비워 둔다(로그인한 사람에게 "가입하기"가 번쩍 보였다 사라지지 않게).
  if (status === 'loading') {
    return <div className="landing-actions" aria-busy="true" />;
  }
  if (auth) {
    const verified = auth.accountStatus === 'ACTIVE';
    return (
      <div className="landing-actions">
        <ButtonLink to={homePathFor(auth.accountStatus)}>
          {verified ? '로비로 가기' : '학적 인증 이어가기'}
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="landing-actions">
      <ButtonLink to={paths.signup} variant="brand">
        가입하고 시작하기
      </ButtonLink>
      <ButtonLink to={paths.login} variant="secondary">
        로그인
      </ButtonLink>
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <img src={sticksLockup} alt="" className="landing-hero__logo" />
      <h1 id="landing-title">우리 학교 마스코트를 졸업시켜라</h1>
      <p className="landing-hero__lead">
        학적 인증을 마친 대학 구성원만 참여하는 대학교 대항전 온라인 윷놀이.
        <br />말 4마리를 먼저 모두 졸업시키는 학교가 이겨요.
      </p>
      <Actions />
    </section>
  );
}
