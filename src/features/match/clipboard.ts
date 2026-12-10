/** 클립보드에 글을 복사한다. 권한이 없거나 지원하지 않으면 던지지 않고 false. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
