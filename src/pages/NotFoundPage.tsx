import { Link } from 'react-router';
import { paths } from '@/app/paths';

export function NotFoundPage() {
  return (
    <main className="ub-page">
      <title>페이지를 찾을 수 없습니다 · 윱놀이</title>
      <h1>페이지를 찾을 수 없습니다</h1>
      <p>주소가 바뀌었거나 없는 페이지입니다.</p>
      <Link to={paths.home}>처음으로 돌아가기</Link>
    </main>
  );
}
