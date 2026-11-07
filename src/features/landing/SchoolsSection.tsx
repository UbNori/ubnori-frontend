import { errorMessage } from '@/shared/api';
import { Button, Spinner } from '@/shared/ui';
import { useUniversities } from '@/features/university/api';
import { SchoolBadge } from '@/features/university/SchoolBadge';

export function SchoolsSection() {
  const { data, isPending, isError, error, refetch, isRefetching } = useUniversities();

  return (
    <section className="landing-section" aria-labelledby="landing-schools">
      <h2 id="landing-schools">참여 학교</h2>
      {isPending && <Spinner label="참여 학교를 불러오는 중" />}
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
            <li key={school.id} className="landing-school">
              <SchoolBadge school={school} />
              <span className="landing-school__name">{school.name}</span>
              {school.mascot && (
                <span className="landing-school__mascot">{school.mascot.name}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
