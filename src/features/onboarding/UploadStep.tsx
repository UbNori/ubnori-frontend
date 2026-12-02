import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { ApiError, errorMessage } from '@/shared/api';
import { SchoolTheme } from '@/shared/theme/SchoolTheme';
import { Button } from '@/shared/ui';
import { useQueryClient } from '@tanstack/react-query';
import { consentKey } from '@/features/consent/api';
import { academicStatusOptions, type SchoolSelection } from './academicStatus';
import { OnboardingHeader } from './OnboardingHeader';
import { formatBytes, MAX_FILE_BYTES, MAX_FILES } from './uploadPolicy';
import { useDocumentUploads } from './useDocumentUploads';
import { useApplyVerification } from './verificationApi';

interface UploadStepProps {
  selection: SchoolSelection;
  /** 학교·학적 상태를 다시 고르러 돌아간다. */
  onBack: () => void;
}

/** 학적 인증 세 번째 단계: 증명서를 올리고 신청한다. 성공하면 계정이 심사 중이 되어 이 화면은 심사 현황으로 바뀐다. */
export function UploadStep({ selection, onBack }: UploadStepProps) {
  const { items, addFiles, retry, remove } = useDocumentUploads();
  const apply = useApplyVerification();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const status = academicStatusOptions.find((o) => o.value === selection.academicStatus);
  const uploading = items.some((i) => i.status === 'uploading');
  const failed = items.some((i) => i.status === 'error');
  const ready = items.length > 0 && !uploading && !failed;

  function pick(event: ChangeEvent<HTMLInputElement>) {
    setProblems(addFiles(Array.from(event.target.files ?? [])));
    setSubmitError(null);
    // 같은 파일을 지웠다가 다시 고를 수 있게 비운다.
    event.target.value = '';
  }

  function submit() {
    setSubmitError(null);
    apply.mutate(
      {
        universityId: selection.school.id,
        academicStatus: selection.academicStatus,
        documentKeys: items.flatMap((i) => (i.key ? [i.key] : [])),
      },
      {
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'CONSENT_REQUIRED') {
            // 약관 버전이 올라가 다시 동의가 필요하다. 동의 현황을 새로 받으면 동의 화면으로 넘어간다.
            void queryClient.invalidateQueries({ queryKey: consentKey });
            return;
          }
          if (error instanceof ApiError && error.code === 'INVALID_UNIVERSITY') {
            setSubmitError(`${error.message} 학교를 다시 골라 주세요.`);
            return;
          }
          setSubmitError(errorMessage(error));
        },
      },
    );
  }

  return (
    <>
      <OnboardingHeader
        title="증명서를 올려 주세요"
        step={2}
        schoolColor={selection.school.primaryColor}
      />
      <main className="ub-page ub-page--narrow">
        <title>증명서 올리기 · 윱놀이</title>
        <SchoolTheme primaryColor={selection.school.primaryColor}>
          <p>
            <strong>{selection.school.name}</strong> · {status?.label} —{' '}
            <strong>{status?.document}</strong>를 올려 주세요.
          </p>

          <div className="onb-notice onb-notice--warning" role="note">
            <strong>개인정보는 가리고 올려 주세요.</strong>
            <p>
              주민등록번호 뒷자리처럼 학교와 학적 상태를 확인하는 데 필요하지 않은 정보는 가려서
              올려 주세요. 이름, 학교, 학적 상태, 발급일은 보여야 심사할 수 있어요. 올린 증명서는
              심사가 끝나고 30일 뒤에 파기돼요.{' '}
              <Link to={paths.documentCollection} target="_blank" rel="noopener">
                증명서 수집·이용 안내
              </Link>
            </p>
          </div>

          <div className="ub-stack">
            <div className="onb-dropzone">
              <input
                ref={inputRef}
                id="document-input"
                className="onb-file-input"
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={pick}
                disabled={items.length >= MAX_FILES}
              />
              <Button
                variant="secondary"
                onClick={() => inputRef.current?.click()}
                disabled={items.length >= MAX_FILES || apply.isPending}
              >
                파일 선택
              </Button>
              <p className="onb-hint">
                PDF, JPG, PNG · 파일당 {formatBytes(MAX_FILE_BYTES)} 이하 · 최대 {MAX_FILES}개
              </p>
            </div>

            {problems.length > 0 && (
              <ul role="alert" className="ub-form-error onb-problems">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}

            {items.length > 0 && (
              <ul className="onb-files" aria-label="올린 파일">
                {items.map((item) => (
                  <li key={item.id} className="onb-file">
                    <div className="onb-file__head">
                      <span className="onb-file__name">{item.file.name}</span>
                      <span className="onb-file__size">{formatBytes(item.file.size)}</span>
                    </div>
                    {item.status === 'uploading' && (
                      <progress
                        max={100}
                        value={item.progress}
                        aria-label={`${item.file.name} 업로드 진행률`}
                      />
                    )}
                    <p className="onb-file__status" aria-live="polite">
                      {item.status === 'uploading' && `올리는 중 ${item.progress}%`}
                      {item.status === 'done' && (
                        <span className="onb-file__done">올리기 완료</span>
                      )}
                      {item.status === 'error' && (
                        <span className="onb-file__error">{item.error}</span>
                      )}
                    </p>
                    <div className="onb-file__actions">
                      {item.status === 'error' && (
                        <Button variant="secondary" onClick={() => retry(item.id)}>
                          다시 시도
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        onClick={() => remove(item.id)}
                        disabled={apply.isPending}
                        aria-label={`${item.file.name} ${item.status === 'uploading' ? '올리기 취소' : '삭제'}`}
                      >
                        {item.status === 'uploading' ? '취소' : '삭제'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {submitError && (
              <p role="alert" className="ub-form-error">
                {submitError}
              </p>
            )}

            <Button fullWidth onClick={submit} disabled={!ready} loading={apply.isPending}>
              인증 신청하기
            </Button>
            {!ready && !apply.isPending && (
              <p className="onb-hint" aria-live="polite">
                {items.length === 0
                  ? '증명서를 한 개 이상 올리면 신청할 수 있어요.'
                  : uploading
                    ? '파일을 올리는 중이에요. 끝나면 신청할 수 있어요.'
                    : '올리지 못한 파일을 다시 시도하거나 삭제해 주세요.'}
              </p>
            )}
            <Button variant="secondary" fullWidth onClick={onBack} disabled={apply.isPending}>
              이전
            </Button>
          </div>
        </SchoolTheme>
      </main>
    </>
  );
}
