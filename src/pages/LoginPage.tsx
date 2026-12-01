import { LoginForm } from '@/features/auth/LoginForm';
import { JacketHeader } from '@/shared/ui';
import './auth.css';

export function LoginPage() {
  return (
    <>
      <JacketHeader layout="centered" title="로그인" hideTitle>
        <p className="auth-greeting">오늘도 우리 학교 대표로</p>
      </JacketHeader>
      <main className="ub-page ub-page--narrow">
        <title>로그인 · 윱놀이</title>
        <LoginForm />
      </main>
    </>
  );
}
