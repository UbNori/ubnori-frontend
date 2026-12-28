const LABELS = ['수료 전', '1학년 수료', '2학년 수료', '3학년 수료', '4학년 수료 · 졸업'];

/** 판을 마친(들어온) 말 수를 학년으로 부른다. 말이 하나 들어올 때마다 한 학년, 넷이 다 들어오면 졸업이다. */
export function completionLabel(finished: number): string {
  return LABELS[Math.min(Math.max(finished, 0), LABELS.length - 1)];
}
