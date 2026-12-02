import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiError, errorMessage } from '@/shared/api';
import { Button, LoadingScreen } from '@/shared/ui';
import { MfaCodeForm } from './MfaCodeForm';
import { mfaSetupKey, mfaStateKey, useMfaSetup, useSubmitMfaCode } from './mfaApi';
import { QrCode } from './QrCode';
import { LogoutButton } from './LogoutButton';

/** 비밀키를 4글자씩 끊어 읽기 쉽게 보여 준다. */
const grouped = (secret: string) => secret.replace(/(.{4})/g, '$1 ').trim();

/** 처음 한 번: 인증 앱에 등록한다(QR을 읽거나 비밀키를 직접 입력). 앱에 나온 코드로 등록을 마친다. */
export function MfaSetupScreen() {
  const queryClient = useQueryClient();
  const setup = useMfaSetup(true);
  const enable = useSubmitMfaCode('enable');

  // 그 사이 다른 곳에서 등록을 마쳤다면(이미 등록됨) 등록이 아니라 코드 입력 화면으로 가야 한다.
  const alreadyEnabled =
    setup.error instanceof ApiError && setup.error.code === 'MFA_ALREADY_ENABLED';
  useEffect(() => {
    if (alreadyEnabled) {
      void queryClient.invalidateQueries({ queryKey: mfaStateKey });
    }
  }, [alreadyEnabled, queryClient]);

  if (setup.isPending) {
    return <LoadingScreen label="등록 정보를 만드는 중" />;
  }
  if (setup.isError) {
    return (
      <main className="ub-page ub-page--narrow ub-stack adm-card">
        <title>2단계 인증 등록 · 윱놀이</title>
        <h1>2단계 인증 등록</h1>
        <p role="alert" className="ub-form-error">
          {errorMessage(setup.error)}
        </p>
        <Button onClick={() => void queryClient.invalidateQueries({ queryKey: mfaStateKey })}>
          다시 시도
        </Button>
        <LogoutButton />
      </main>
    );
  }

  return (
    <main className="ub-page ub-page--narrow ub-stack adm-card">
      <title>2단계 인증 등록 · 윱놀이</title>
      <h1>2단계 인증 등록</h1>
      <p>
        관리자 화면은 비밀번호 말고도 인증 앱의 코드가 필요해요. 구글 OTP, Authy 같은 인증 앱으로
        아래 QR을 읽어 등록하고, 앱에 나온 6자리 코드를 입력해 주세요.
      </p>
      <QrCode value={setup.data.otpauthUri} label="2단계 인증 등록용 QR 코드" />
      <details>
        <summary>QR을 읽을 수 없나요?</summary>
        <p>인증 앱에서 직접 입력을 고르고 아래 키를 넣어 주세요(시간 기반).</p>
        <p>
          <code className="adm-secret">{grouped(setup.data.secret)}</code>
        </p>
      </details>
      <p className="adm-warning" role="note">
        이 QR과 키는 <strong>한 번만</strong> 보여 드려요. 등록을 마치면 다시 볼 수 없고, 남에게
        보여 주면 안 돼요.
      </p>
      <MfaCodeForm
        mutation={enable}
        submitLabel="등록 완료"
        onError={(error) => {
          // 등록을 시작하지 않았거나 이미 끝난 상태: 서버 상태를 다시 확인해 알맞은 화면으로 간다.
          if (error.code === 'MFA_NOT_SET_UP' || error.code === 'MFA_ALREADY_ENABLED') {
            void queryClient.removeQueries({ queryKey: mfaSetupKey });
            void queryClient.invalidateQueries({ queryKey: mfaStateKey });
          }
        }}
      />
      <LogoutButton />
    </main>
  );
}
