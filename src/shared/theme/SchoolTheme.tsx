import type { ReactNode } from 'react';
import { schoolThemeVars } from './schoolColor';

interface SchoolThemeProps {
  /** 학교 대표색(#RRGGBB). */
  primaryColor: string;
  children: ReactNode;
}

/** 안쪽 화면에 학교 컬러 테마를 입힌다. 레이아웃에는 영향을 주지 않는다. */
export function SchoolTheme({ primaryColor, children }: SchoolThemeProps) {
  return <div style={{ display: 'contents', ...schoolThemeVars(primaryColor) }}>{children}</div>;
}
