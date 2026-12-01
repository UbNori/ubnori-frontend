import { paths } from '@/app/paths';
import { homePathFor } from '@/features/auth/access';
import { useAuth } from '@/features/auth/authContext';
import { ButtonLink, JacketHeader } from '@/shared/ui';
import { HeroArt } from './HeroArt';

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
        가입하고 우리 학교로 뛰기
      </ButtonLink>
      <ButtonLink to={paths.login} variant="secondary">
        로그인
      </ButtonLink>
    </div>
  );
}

/** 말이 하나 날 때마다 한 학년씩 올라 다섯 번째가 졸업이다. */
const GRADES = ['1학년', '2학년', '3학년', '4학년', '졸업'];

/** 첫 화면의 머리: 큰 제목과 장식 그림. */
export function HeroHeader() {
  return (
    <JacketHeader
      layout="hero"
      title={
        <>
          우리 학교 이름 걸고, <br />윷 한 판
        </>
      }
    >
      <HeroArt />
    </JacketHeader>
  );
}

/** 머리 아래의 한 줄 소개, 진급 순서, 가입·로그인(또는 이어가기) 버튼. */
export function HeroIntro() {
  return (
    <section className="landing-hero" aria-label="윱놀이 소개">
      <p className="landing-hero__lead">
        말이 하나 날 때마다 한 학년. 넷을 먼저 내면 <strong>졸업</strong>, 우리 학교의 승리예요.
      </p>
      <ol className="landing-grades" aria-label="진급 순서">
        {GRADES.map((grade) => (
          <li key={grade}>{grade}</li>
        ))}
      </ol>
      <Actions />
      <p className="landing-hero__note">학적 인증을 마친 대학 구성원만 참여할 수 있어요.</p>
    </section>
  );
}
