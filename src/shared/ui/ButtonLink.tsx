import { Link, type LinkProps } from 'react-router';

interface ButtonLinkProps extends LinkProps {
  variant?: 'primary' | 'brand' | 'secondary';
}

/** 버튼 모양의 링크. 화면을 옮기는 것은 button이 아니라 링크로 만든다. */
export function ButtonLink({ variant = 'primary', className, ...rest }: ButtonLinkProps) {
  const classes = ['ub-btn', `ub-btn--${variant}`, className].filter(Boolean).join(' ');
  return <Link {...rest} className={classes} />;
}
