import { errorMessage } from '@/shared/api';
import { Button, SkeletonCircle, SkeletonStatus } from '@/shared/ui';
import { useUniversities } from '@/features/university/api';
import { SchoolBadge } from '@/features/university/SchoolBadge';

export function SchoolsSection() {
  const { data, isPending, isError, error, refetch, isRefetching } = useUniversities();

  return (
    <section className="landing-section" aria-labelledby="landing-schools">
      {/* 불러오는 중·오류·빈 목록에서는 개수를 붙이지 않는다("0곳"이라고 쓰지 않는다). */}
      <h2 id="landing-schools">{data?.length ? `참여 학교 ${data.length}곳` : '참여 학교'}</h2>
      {isPending && (
        <SkeletonStatus label="참여 학교를 불러오는 중">
          <div className="landing-schools">
            {Array.from({ length: 12 }, (_, cell) => (
              <span key={cell} className="landing-school">
                <SkeletonCircle size="2.75rem" />
              </span>
            ))}
          </div>
        </SkeletonStatus>
      )}
      {isError && (
        <div className="landing-state" role="alert">
          <p>{errorMessage(error)}</p>
          <Button variant="secondary" loading={isRefetching} onClick={() => refetch()}>
            다시 시도
          </Button>
        </div>
      )}
      {data && data.length === 0 && (
        <p className="landing-state">참여 학교를 준비하고 있어요. 곧 만나요!</p>
      )}
      {data && data.length > 0 && (
        <ul className="landing-schools">
          {data.map((school) => (
            <li key={school.id} className="landing-school" title={school.name}>
              <SchoolBadge school={school} labelled />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
