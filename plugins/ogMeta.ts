import type { HtmlTagDescriptor, Plugin } from 'vite';

/**
 * 빌드 환경변수 VITE_SITE_URL(배포 주소)을 검사해 `https://호스트[:포트]`만 돌려준다. 비어 있으면 null이다.
 * 잘못된 값이면 빌드를 멈춘다. 그대로 두면 미리보기 그림이 조용히 깨진다. 그림은 사이트 뿌리에 있으므로
 * 경로·물음표·#·계정이 붙은 주소도 잘못된 값이다.
 */
export function siteUrl(value: string | undefined): string | null {
  const configured = value?.trim();
  if (!configured) {
    return null;
  }
  const url = /^https?:\/\//i.test(configured) ? URL.parse(configured) : null;
  const rootOnly =
    url && /^\/+$/.test(url.pathname) && !url.search && !url.hash && !url.username && !url.password;
  if (!rootOnly) {
    throw new Error(
      `VITE_SITE_URL은 경로 없는 http 또는 https 주소여야 합니다(예: https://example.com): '${configured}'`,
    );
  }
  return url.origin;
}

/** 배포 주소에 따라 달라지는 링크 미리보기 태그. 그림은 전체 주소가 있어야 해서 주소가 있을 때만 넣는다. */
export function ogTags(url: string | null): HtmlTagDescriptor[] {
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({
    tag: 'meta',
    attrs,
    injectTo: 'head',
  });
  const card = meta({ name: 'twitter:card', content: url ? 'summary_large_image' : 'summary' });
  if (!url) {
    return [card];
  }
  return [
    card,
    meta({ property: 'og:image', content: `${url}/og-image.png` }),
    meta({ property: 'og:image:width', content: '1200' }),
    meta({ property: 'og:image:height', content: '630' }),
    meta({ property: 'og:image:alt', content: '윱놀이 — 우리 학교 이름 걸고, 윷 한 판' }),
  ];
}

export function ogMeta(): Plugin {
  let url: string | null = null;
  return {
    name: 'ubnori-og-meta',
    configResolved(config) {
      url = siteUrl(config.env.VITE_SITE_URL as string | undefined);
    },
    transformIndexHtml: () => ogTags(url),
  };
}
