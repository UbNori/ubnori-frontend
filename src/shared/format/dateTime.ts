const dateTime = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
});

/** 서버가 준 UTC 시각(ISO-8601)을 한국 시간의 읽기 쉬운 문장으로 바꾼다. 없으면 빈 문자열. */
export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTime.format(new Date(iso)) : '';
}
