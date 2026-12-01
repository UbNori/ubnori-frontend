import { paths } from '@/app/paths';
import { useAuth } from '@/features/auth/authContext';
import { ButtonLink } from '@/shared/ui';

/** 페이지 끝의 마지막 가입 유도. 로그인한 사람에게는 보이지 않는다. */
export function ClosingSection() {
  const { status, auth } = useAuth();
  if (status === 'loading' || auth) {
    return null;
  }
  return (
    <section className="landing-closing" aria-labelledby="landing-closing">
      <div className="ub-jacket__hem" aria-hidden="true" />
      <div className="landing-closing__body">
        <h2 id="landing-closing">우리 학교의 이름으로 던질 준비 되셨나요?</h2>
        <ButtonLink to={paths.signup} variant="brand">
          가입하고 시작하기
        </ButtonLink>
      </div>
    </section>
  );
}
