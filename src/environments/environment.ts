export const environment = {
  production: true,
  /** Relative: resolved by proxy.conf.json (ng serve) or src/api-proxy.ts (SSR server). */
  apiUrl: '/api',
} as const;
