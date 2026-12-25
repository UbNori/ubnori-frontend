import { type ChangeEvent, useRef, useState } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import { Button } from '@/shared/ui';
import { MAX_FILE_BYTES, MAX_FILES, formatBytes } from './uploadPolicy';
import type { useDocumentUploads } from './useDocumentUploads';
import './onboarding.css';

/** 증명서를 올리기 전에 알리는 개인정보 안내. */
export function PrivacyNotice() {
  return (
    <div className="onb-notice onb-notice--warning" role="note">
      <strong>개인정보는 가리고 올려 주세요.</strong>
      <p>
        주민등록번호 뒷자리처럼 학교와 학적 상태를 확인하는 데 필요하지 않은 정보는 가려서 올려
        주세요. 이름, 학교, 학적 상태, 발급일은 보여야 심사할 수 있어요. 올린 증명서는 심사가 끝나고
        30일 뒤에 파기돼요.{' '}
        <Link to={paths.documentCollection} target="_blank" rel="noopener">
          증명서 수집·이용 안내
        </Link>
      </p>
    </div>
  );
}

interface DocumentPickerProps {
  uploads: ReturnType<typeof useDocumentUploads>;
  /** 신청을 보내는 중. 파일을 더하거나 지우지 못하게 한다. */
  busy: boolean;
  /** 파일을 고를 때마다 부른다(지난 신청 오류를 지우는 데 쓴다). */
  onPick: () => void;
}

/** 증명서 파일 고르기와 올린 파일 목록. 최초 인증과 학적 상태 변경이 함께 쓴다. */
export function DocumentPicker({ uploads, busy, onPick }: DocumentPickerProps) {
  const { items, addFiles, retry, remove } = uploads;
  const inputRef = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    setProblems(addFiles(Array.from(event.target.files ?? [])));
    onPick();
    // 같은 파일을 지웠다가 다시 고를 수 있게 비운다.
    event.target.value = '';
  }

  return (
    <>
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
          disabled={items.length >= MAX_FILES || busy}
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
                {item.status === 'done' && <span className="onb-file__done">올리기 완료</span>}
                {item.status === 'error' && <span className="onb-file__error">{item.error}</span>}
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
                  disabled={busy}
                  aria-label={`${item.file.name} ${item.status === 'uploading' ? '올리기 취소' : '삭제'}`}
                >
                  {item.status === 'uploading' ? '취소' : '삭제'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
