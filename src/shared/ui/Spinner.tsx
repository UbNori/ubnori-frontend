interface SpinnerProps {
  size?: 'sm' | 'md';
  /** 버튼 안처럼 바깥이 이미 상태를 알리는 곳에서는 스크린리더에 숨긴다. */
  decorative?: boolean;
  label?: string;
}

export function Spinner({ size = 'md', decorative = false, label = '불러오는 중' }: SpinnerProps) {
  return (
    <span
      className={`ub-spinner ub-spinner--${size}`}
      role={decorative ? undefined : 'status'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
    />
  );
}

/** 화면 전체를 기다릴 때 가운데에 보여 주는 로딩. */
export function LoadingScreen({ label = '불러오는 중' }: { label?: string }) {
  return (
    <div className="ub-loading-screen">
      <Spinner label={label} />
      <p aria-hidden="true">{label}</p>
    </div>
  );
}
