import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> {
  label: ReactNode;
  /** 라벨 옆에 붙는 보조 내용(예: "보기" 링크). 라벨 바깥에 두어 눌러도 체크가 바뀌지 않는다. */
  trailing?: ReactNode;
  /** 있으면 오류 상태로 보여 준다. */
  error?: string;
}

export function Checkbox({ label, trailing, error, className, ...rest }: CheckboxProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={['ub-check', className].filter(Boolean).join(' ')}>
      <div className="ub-check__row">
        <input
          {...rest}
          id={id}
          type="checkbox"
          className="ub-check__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <label htmlFor={id} className="ub-check__label">
          {label}
        </label>
        {trailing}
      </div>
      {error && (
        <p id={errorId} className="ub-field__error">
          {error}
        </p>
      )}
    </div>
  );
}
