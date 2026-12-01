import { SignupForm } from '@/features/auth/SignupForm';
import { JacketHeader } from '@/shared/ui';

export function SignupPage() {
  return (
    <>
      <JacketHeader title="입학 원서 쓰기" />
      <main className="ub-page ub-page--narrow">
        <title>회원가입 · 윱놀이</title>
        <SignupForm />
      </main>
    </>
  );
}
