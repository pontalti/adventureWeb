import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    title: 'Adventure Library',
    loadComponent: () =>
      import('./features/library/library-page/library-page').then((m) => m.LibraryPage),
  },
  {
    path: 'play/:gameId',
    title: 'Adventure',
    loadComponent: () => import('./features/game/game-page/game-page').then((m) => m.GamePage),
  },
  { path: '**', redirectTo: '' },
];
