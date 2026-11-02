import { LoginForm } from '@/features/auth/LoginForm';

export function LoginPage() {
  return (
    <main className="ub-page ub-page--narrow">
      <title>로그인 · 윱놀이</title>
      <h1>로그인</h1>
      <LoginForm />
    </main>
  );
}
