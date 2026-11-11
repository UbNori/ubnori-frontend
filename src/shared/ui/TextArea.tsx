import { useId, type TextareaHTMLAttributes } from 'react';

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: string;
  /** 입력 아래 도움말. */
  hint?: string;
  /** 있으면 오류 상태로 보여 준다. */
  error?: string;
}

/** 여러 줄 입력. 라벨·도움말·오류 연결은 TextField와 같다. */
export function TextArea({ label, hint, error, className, ...rest }: TextAreaProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={['ub-field', className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className="ub-field__label">
        {label}
      </label>
      <textarea
        {...rest}
        id={id}
        className="ub-field__input ub-field__textarea"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint && (
        <p id={hintId} className="ub-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="ub-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
