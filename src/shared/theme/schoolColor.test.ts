import { describe, expect, it } from 'vitest';
import { contrastRatio, isHexColor, readableTextOn, schoolThemeVars } from './schoolColor';

describe('학교 테마', () => {
  it('#RRGGBB 형식만 컬러로 인정한다', () => {
    expect(isHexColor('#1a2b3c')).toBe(true);
    expect(isHexColor('#fff')).toBe(false);
    expect(isHexColor('red')).toBe(false);
    expect(isHexColor('#12345g')).toBe(false);
  });

  it('흰색과 검정의 대비는 21:1이다', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 0);
  });

  it('어두운 학교 컬러에는 흰 글자, 밝은 컬러에는 남색 글자를 쓴다', () => {
    expect(readableTextOn('#8b0000')).toBe('#ffffff');
    expect(readableTextOn('#ffd700')).toBe('#14213d');
  });

  it('흰색·남색 모두 대비가 부족한 중간 밝기 컬러에는 검정을 쓴다', () => {
    expect(readableTextOn('#ff0000')).toBe('#000000');
  });

  it.each(['#000000', '#7f7f7f', '#808080', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#f2b134'])(
    '%s 위의 글자는 항상 읽을 수 있는 대비(4.5:1 이상)를 갖는다',
    (color) => {
      expect(contrastRatio(color, readableTextOn(color))).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('학교 컬러로 테마 변수를 만든다', () => {
    expect(schoolThemeVars('#8b0000')).toMatchObject({
      '--school-primary': '#8b0000',
      '--school-on-primary': '#ffffff',
    });
  });

  it('옅은 배경색은 학교 컬러를 흰색 쪽으로 섞은 값이다', () => {
    const vars = schoolThemeVars('#000000') as Record<string, string>;
    expect(vars['--school-primary-soft']).toBe('#e0e0e0');
  });

  it('형식이 틀리면 아무것도 덮어쓰지 않아 브랜드 기본색이 쓰인다', () => {
    expect(schoolThemeVars('not-a-color')).toEqual({});
  });
});
