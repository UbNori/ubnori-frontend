import { SignupForm } from '@/features/auth/SignupForm';

export function SignupPage() {
  return (
    <main className="ub-page ub-page--narrow">
      <title>회원가입 · 윱놀이</title>
      <h1>회원가입</h1>
      <SignupForm />
    </main>
  );
}
