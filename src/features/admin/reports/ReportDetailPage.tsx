import { useParams } from 'react-router';

export function ReportDetailPage() {
  const id = Number(useParams().id);
  return (
    <main className="ub-page">
      <h1>신고 #{id}</h1>
    </main>
  );
}
