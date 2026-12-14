import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  /*
  Depends on a game id that only exists at runtime, so it cannot be prerendered.
  The screen fetches the game in the browser.
  */
  {
    path: 'play/:gameId',
    renderMode: RenderMode.Client,
  },
  /*
  The library shell (hero, search, filters) is prerendered at build time;
  the book list itself is fetched in the browser, since the API is not
  running during the build.
  */
  {
    path: '**',
    renderMode: RenderMode.Prerender,
  },
];
