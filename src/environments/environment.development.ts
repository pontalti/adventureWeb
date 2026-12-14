export const environment = {
  production: false,
  /** Relative: resolved by proxy.conf.json (ng serve) or src/api-proxy.ts (SSR server). */
  apiUrl: '/api',
} as const;
