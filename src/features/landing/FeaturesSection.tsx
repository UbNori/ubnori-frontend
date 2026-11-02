const FEATURES = [
  {
    title: '진짜 우리 학교 사람끼리',
    body: '재학생, 휴학생, 졸업생 모두 증명서로 학적을 인증한 사람만 들어올 수 있어요.',
  },
  {
    title: '학교 대항전',
    body: '말은 우리 학교 마스코트예요. 이긴 판은 학교 점수로 쌓여 학교 랭킹에 반영돼요.',
  },
  {
    title: '1:1 실시간 대전',
    body: '다른 학교 사람과 자동으로 붙는 빠른 대전, 초대 코드로 친구와 하는 친선전을 즐겨요.',
  },
];

export function FeaturesSection() {
  return (
    <section className="landing-section" aria-labelledby="landing-features">
      <h2 id="landing-features">윱놀이는 이런 게임이에요</h2>
      <ul className="landing-cards">
        {FEATURES.map((feature) => (
          <li key={feature.title} className="landing-card">
            <h3>{feature.title}</h3>
            <p>{feature.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
