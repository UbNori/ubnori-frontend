import { MfaCodeForm } from './MfaCodeForm';
import { LogoutButton } from './LogoutButton';
import { useSubmitMfaCode } from './mfaApi';

/** 로그인마다: 인증 앱의 코드를 입력해 관리자 화면을 연다. */
export function MfaVerifyScreen() {
  const verify = useSubmitMfaCode('verify');
  return (
    <main className="ub-page ub-page--narrow ub-stack adm-card">
      <title>2단계 인증 · 윱놀이</title>
      <h1>2단계 인증</h1>
      <p>관리자 화면을 열려면 인증 앱에 나온 6자리 코드를 입력해 주세요.</p>
      <MfaCodeForm mutation={verify} submitLabel="확인" />
      <LogoutButton />
    </main>
  );
}
