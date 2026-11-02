export interface RankingEntry {
  schoolId: number;
  schoolName: string;
  /** 학교 점수. */
  score: number;
}

/**
 * 학교 랭킹 미리보기. 백엔드의 랭킹 API(M4)가 생기기 전에는 보여 줄 데이터가 없어 빈 상태로 안내한다.
 * 데이터가 연결되면 entries만 채워 주면 된다(점수 높은 순으로 상위 몇 곳만 넘긴다).
 */
export function RankingPreview({ entries }: { entries: RankingEntry[] }) {
  return (
    <section className="landing-section" aria-labelledby="landing-ranking">
      <h2 id="landing-ranking">학교 랭킹</h2>
      {entries.length === 0 ? (
        <p className="landing-state">대항전이 시작되면 학교별 순위가 여기에 실시간으로 나타나요.</p>
      ) : (
        <ol className="landing-ranking">
          {entries.map((entry, index) => (
            <li key={entry.schoolId} className="landing-ranking__row">
              <span className="landing-ranking__rank">{index + 1}</span>
              <span className="landing-ranking__name">{entry.schoolName}</span>
              <span className="landing-ranking__score">
                {entry.score.toLocaleString('ko-KR')}점
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
