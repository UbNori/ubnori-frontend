import { paths } from '@/app/paths';
import { JacketHeader } from '@/shared/ui';

/** 학적 상태 변경 신청. */
export function AcademicStatusPage() {
  return (
    <>
      <JacketHeader title="학적 상태 바꾸기" back={{ to: paths.me, label: '마이페이지' }} />
      <main className="ub-page ub-page--narrow ub-stack">
        <title>학적 상태 바꾸기 · 윱놀이</title>
      </main>
    </>
  );
}
