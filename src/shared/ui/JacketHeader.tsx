import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { paths } from '@/app/paths';
import whiteLogo from '@/assets/brand/ubnori-wordmark-white.svg';
import navyLogo from '@/assets/brand/ubnori-wordmark.svg';
import { isHexColor, readableTextOn, schoolThemeVars } from '@/shared/theme/schoolColor';

interface JacketHeaderProps {
  /** 있으면 화면 제목(h1)으로 보여 준다. */
  title?: ReactNode;
  /** 제목을 눈에만 숨긴다. 시안에 제목이 없는 화면도 화면낭독기에는 어느 화면인지 알려야 한다. */
  hideTitle?: boolean;
  /** centered: 큰 로고를 가운데에(로그인). hero: 첫 화면의 큰 제목. */
  layout?: 'default' | 'centered' | 'hero';
  /** 있으면 학교 색 머리가 된다. #RRGGBB가 아니면 남색 머리다. */
  schoolColor?: string;
  back?: { to: string; label: string };
  /** 단계 표시. current는 0부터 센다. */
  steps?: { labels: readonly string[]; current: number };
  children?: ReactNode;
}

/**
 * 과잠 모양의 화면 머리: 남색(또는 학교 색) 바탕에 첫 화면으로 가는 로고, 제목, 밑단 줄무늬. 머리 안의 글자색과 초점 테두리는
 * 바탕에서 읽히는 색을 따른다.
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
  // 로고는 흰색과 남색 두 가지뿐이라, 글자가 흰색인 바탕에만 흰 로고를 쓴다.
  const lightText = !school || readableTextOn(school) === '#ffffff';
  const classes = [
    'ub-jacket',
    layout !== 'default' && `ub-jacket--${layout}`,
    school && 'ub-jacket--school',
    !lightText && 'ub-jacket--light',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <header className={classes} style={school ? schoolThemeVars(school) : undefined}>
      <div className="ub-jacket__inner">
        <Link to={paths.home} aria-label="윱놀이 홈" className="ub-jacket__home">
          <img src={lightText ? whiteLogo : navyLogo} alt="" className="ub-jacket__logo" />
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
