import { describe, expect, it } from 'vitest';
import { contentTypeOf, formatBytes, MAX_FILE_BYTES, validateFile } from './uploadPolicy';

const file = (name: string, type: string, size = 1000) => ({ name, type, size });

describe('증명서 파일 사전 검사', () => {
  it.each([
    ['a.pdf', 'application/pdf'],
    ['a.jpg', 'image/jpeg'],
    ['a.png', 'image/png'],
  ])('%s(%s)는 올릴 수 있다', (name, type) => {
    expect(validateFile(file(name, type))).toBeNull();
  });

  it('브라우저가 종류를 비워 줘도 확장자로 판단한다(대소문자 무관)', () => {
    expect(contentTypeOf(file('증명서.PDF', ''))).toBe('application/pdf');
    expect(contentTypeOf(file('사진.jpeg', ''))).toBe('image/jpeg');
  });

  it.each([
    ['a.gif', 'image/gif'],
    ['a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['a.txt', ''],
    ['noextension', ''],
  ])('%s(%s)는 막는다', (name, type) => {
    expect(validateFile(file(name, type))).toBe('PDF, JPG, PNG 파일만 올릴 수 있어요.');
  });

  it('종류가 허용 목록에 없으면 확장자가 맞아도 막는다(이름만 바꾼 파일)', () => {
    expect(contentTypeOf(file('a.pdf', 'text/html'))).toBeNull();
  });

  it('빈 파일과 10MB를 넘는 파일은 막고, 딱 10MB는 허용한다', () => {
    expect(validateFile(file('a.pdf', 'application/pdf', 0))).toBe('빈 파일은 올릴 수 없어요.');
    expect(validateFile(file('a.pdf', 'application/pdf', MAX_FILE_BYTES))).toBeNull();
    expect(validateFile(file('a.pdf', 'application/pdf', MAX_FILE_BYTES + 1))).toContain(
      '10MB 이하',
    );
  });

  it('크기를 읽기 쉽게 보여 준다', () => {
    expect(formatBytes(500)).toBe('1KB');
    expect(formatBytes(2048)).toBe('2KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5MB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5MB');
  });
});
