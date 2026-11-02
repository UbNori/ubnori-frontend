const STEPS = [
  {
    title: '입학',
    body: '우리 학교 마스코트 말 4마리가 입학 대기석에서 출발해요. 윷가락을 던져 도·개·걸·윷·모·빽도만큼 움직이고, 윷과 모는 한 번 더 던질 수 있어요.',
  },
  {
    title: '진급',
    body: '말이 한 마리 나갈 때마다 학년이 올라가요. 1학년 수료는 2학년, 2학년 수료는 3학년, 3학년 수료는 4학년이 돼요.',
  },
  {
    title: '휴학',
    body: '상대 말이 있는 칸에 멈추면 그 말은 입학 대기로 돌아가요. 잡은 쪽은 한 번 더 던져요. 내 말이 있는 칸에 멈추면 스터디 그룹으로 함께 움직여요.',
  },
  {
    title: '졸업',
    body: '말 4마리를 먼저 모두 내보낸 학교가 이겨요. 4학년 수료가 곧 졸업이에요.',
  },
];

export function RulesSection() {
  return (
    <section className="landing-section" aria-labelledby="landing-rules">
      <h2 id="landing-rules">이렇게 놀아요</h2>
      <p className="landing-section__lead">
        규칙은 우리가 아는 윷놀이 그대로, 용어만 대학 생활로 바뀌었어요.
      </p>
      <ol className="landing-cards landing-steps">
        {STEPS.map((step) => (
          <li key={step.title} className="landing-card">
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
      <p className="landing-note">
        던지기와 말 고르기는 각각 20초 안에 해야 해요. 모든 판정은 서버가 해서 공정해요.
      </p>
    </section>
  );
}
