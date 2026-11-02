import { useId, type InputHTMLAttributes } from 'react';

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  /** 입력 아래 도움말. */
  hint?: string;
  /** 있으면 오류 상태로 보여 준다. */
  error?: string;
}

export function TextField({ label, hint, error, className, ...rest }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={['ub-field', className].filter(Boolean).join(' ')}>
      <label htmlFor={id} className="ub-field__label">
        {label}
      </label>
      <input
        {...rest}
        id={id}
        className="ub-field__input"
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
