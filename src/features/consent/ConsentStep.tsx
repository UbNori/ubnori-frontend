import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError, errorMessage } from '@/shared/api';
import { OnboardingHeader } from '@/features/onboarding/OnboardingHeader';
import { Button, Checkbox } from '@/shared/ui';
import { useAgreeConsents, useConsents, type ConsentItem, type ConsentType } from './api';
import { consentOrder, legalDocuments } from './documents';
import './consentStep.css';

/**
 * 학적 인증 첫 단계: 필수 약관 동의. 서버가 정한 현재 버전을 그대로 돌려보내므로, 화면을 연 사이에 문서 버전이 올라갔다면
 * 서버가 거절하고(INVALID_CONSENT) 이 화면은 현황을 새로 불러와 다시 동의를 받는다.
 */
export function ConsentStep({ items }: { items: ConsentItem[] }) {
  const { refetch } = useConsents(false);
  const agree = useAgreeConsents();
  const [checked, setChecked] = useState<Record<ConsentType, boolean>>({
    TERMS_OF_SERVICE: false,
    PRIVACY_POLICY: false,
    DOCUMENT_COLLECTION: false,
  });
  const [showError, setShowError] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const ordered = consentOrder
    .map((type) => items.find((item) => item.type === type))
    .filter((item): item is ConsentItem => item !== undefined);
  const allChecked = ordered.every((item) => checked[item.type]);

  function toggle(type: ConsentType, value: boolean) {
    setChecked((current) => ({ ...current, [type]: value }));
    setFormError(null);
  }

  function toggleAll(value: boolean) {
    setChecked({
      TERMS_OF_SERVICE: value,
      PRIVACY_POLICY: value,
      DOCUMENT_COLLECTION: value,
    });
    setFormError(null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!allChecked) {
      setShowError(true);
      return;
    }
    agree.mutate(ordered, {
      onError: (error) => {
        if (error instanceof ApiError && error.code === 'INVALID_CONSENT') {
          // 문서 버전이 바뀌었다. 최신 현황을 받아 오면 화면이 새 버전으로 바뀐다.
          setChecked({
            TERMS_OF_SERVICE: false,
            PRIVACY_POLICY: false,
            DOCUMENT_COLLECTION: false,
          });
          void refetch();
        }
        setFormError(errorMessage(error));
      },
    });
  }

  return (
    <>
      <OnboardingHeader title="약관에 동의해 주세요" step={0} />
      <main className="ub-page ub-page--narrow ub-stack">
        <title>약관 동의 · 윱놀이</title>
        <p className="consent-lead">
          학적 인증을 시작하기 전에 아래 내용을 읽고 동의해 주세요. 세 가지 모두 동의해야 증명서를
          올릴 수 있습니다.
        </p>
        <form className="ub-stack" onSubmit={submit} noValidate>
          <div className="consent-card consent-card--all">
            <Checkbox
              label={<strong>전체 동의</strong>}
              checked={allChecked}
              onChange={(e) => toggleAll(e.target.checked)}
            />
          </div>
          <div className="consent-card">
            {ordered.map((item) => {
              const document = legalDocuments[item.type];
              return (
                <Checkbox
                  key={item.type}
                  label={`(필수) ${document.summary}에 동의합니다`}
                  checked={checked[item.type]}
                  onChange={(e) => toggle(item.type, e.target.checked)}
                  error={
                    showError && !checked[item.type] ? '동의해야 계속할 수 있습니다.' : undefined
                  }
                  trailing={
                    <Link
                      to={document.path}
                      target="_blank"
                      rel="noopener"
                      aria-label={`${document.title} 보기 (새 창)`}
                    >
                      보기
                    </Link>
                  }
                />
              );
            })}
          </div>
          {formError && (
            <p role="alert" className="ub-form-error">
              {formError}
            </p>
          )}
          <Button type="submit" fullWidth loading={agree.isPending}>
            동의하고 계속하기
          </Button>
        </form>
      </main>
    </>
  );
}
