import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import whiteLogo from '@/assets/brand/ubnori-wordmark-white.svg';
import { isHexColor, schoolThemeVars } from '@/shared/theme/schoolColor';

interface JacketHeaderProps {
  /** 있으면 화면 제목(h1)으로 보여 준다. */
  title?: ReactNode;
  /** 제목을 눈에만 숨긴다. 시안에 제목이 없는 화면도 화면낭독기에는 어느 화면인지 알려야 한다. */
  hideTitle?: boolean;
  /** centered: 큰 로고를 가운데에(로그인). hero: 첫 화면의 큰 제목. */
  layout?: 'default' | 'centered' | 'hero';
  /** 있으면 머리 아래 끈이 학교 색이 된다. #RRGGBB가 아니면 바꾸지 않는다. */
  schoolColor?: string;
  back?: { to: string; label: string };
  /** 단계 표시. current는 0부터 센다. */
  steps?: { labels: readonly string[]; current: number };
  children?: ReactNode;
}

/**
 * 화면 머리: 나무 현판에 첫 화면으로 가는 흰 로고와 제목, 아래 단청 줄(학교 화면은 학교 색 끈). 이름의 Jacket은 처음 디자인
 * (과잠)에서 왔고 클래스 이름과 함께 그대로 둔다.
 */
export function JacketHeader({
  title,
  hideTitle = false,
  layout = 'default',
  schoolColor,
  back,
  steps,
  children,
}: JacketHeaderProps) {
  const school = schoolColor && isHexColor(schoolColor) ? schoolColor : undefined;
  const classes = [
    'ub-jacket',
    layout !== 'default' && `ub-jacket--${layout}`,
    school && 'ub-jacket--school',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <header className={classes} style={school ? schoolThemeVars(school) : undefined}>
      <div className="ub-jacket__inner">
        <Link to={paths.home} aria-label="윱놀이 홈" className="ub-jacket__home">
          <img src={whiteLogo} alt="" className="ub-jacket__logo" />
        </Link>
        {back && (
          <Link to={back.to} className="ub-jacket__back">
            <span aria-hidden="true">← </span>
            {back.label}
          </Link>
        )}
        {title && (
          <h1 className={hideTitle ? 'ub-visually-hidden' : 'ub-jacket__title'}>{title}</h1>
        )}
        {steps && (
          <ol
            className="ub-jacket__steps"
            aria-label={`${steps.labels.length}단계 중 ${steps.current + 1}단계`}
          >
            {steps.labels.map((label, index) => (
              <li
                key={label}
                className={index < steps.current ? 'ub-jacket__step--done' : undefined}
                aria-current={index === steps.current ? 'step' : undefined}
              >
                {label}
              </li>
            ))}
          </ol>
        )}
        {children}
      </div>
      <div className="ub-jacket__hem" aria-hidden="true" />
    </header>
  );
}
