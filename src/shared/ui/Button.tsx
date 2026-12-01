import type { ButtonHTMLAttributes } from 'react';
import { Spinner } from './Spinner';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** brand는 가입 전 화면의 주요 버튼(주홍). primary는 남색이고, 학교 테마 안에서는 학교 색이다. */
  variant?: 'primary' | 'brand' | 'secondary' | 'danger';
  /** 처리 중. 누를 수 없게 막고 스피너를 보여 준다(중복 제출 방지). */
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = ['ub-btn', `ub-btn--${variant}`, fullWidth && 'ub-btn--full', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button
      {...rest}
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <Spinner size="sm" decorative />}
      {children}
    </button>
  );
}
