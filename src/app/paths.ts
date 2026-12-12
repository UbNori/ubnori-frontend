/** 화면 주소. 링크와 이동은 문자열을 직접 쓰지 않고 여기서 가져온다. */
export const paths = {
  home: '/',
  login: '/login',
  signup: '/signup',
  onboarding: '/onboarding',
  terms: '/terms',
  privacy: '/privacy',
  documentCollection: '/document-collection',
  lobby: '/lobby',
  game: (gameId: string) => `/game/${gameId}`,
  ranking: '/ranking',
  me: '/me',
  admin: '/admin',
  adminVerifications: '/admin/verifications',
  adminVerification: (id: number | string) => `/admin/verifications/${id}`,
  adminReports: '/admin/reports',
  adminReport: (id: number | string) => `/admin/reports/${id}`,
} as const;
