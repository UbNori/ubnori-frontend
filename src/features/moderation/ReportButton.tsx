import { useState, type ReactNode } from 'react';
import { Button } from '@/shared/ui';
import { ReportDialog } from './ReportDialog';

interface ReportButtonProps {
  gameId: string;
  opponent: string;
  children: ReactNode;
  'aria-label'?: string;
  className?: string;
}

/** 누르면 신고 창을 띄우는 버튼. */
export function ReportButton({
  gameId,
  opponent,
  children,
  'aria-label': label,
  className,
}: ReportButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        className={className}
        aria-label={label}
        onClick={() => setOpen(true)}
      >
        {children}
      </Button>
      {open && <ReportDialog gameId={gameId} opponent={opponent} onClose={() => setOpen(false)} />}
    </>
  );
}
