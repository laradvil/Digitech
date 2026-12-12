import { Routes } from '@angular/router';
import {
  lockedSessionGuard,
  signedOutOnlyGuard,
} from '@lib/console-data-access';

export const initRoutes: Routes = [
  {
    path: 'signin/activate',
    title: 'Activate account',
    canActivate: [signedOutOnlyGuard],
    loadComponent: async () =>
      (await import('@lib/console-shell-lockscreen')).ConsoleShellActivate,
  },
  {
    path: 'signin',
    title: 'Sign in',
    canActivate: [signedOutOnlyGuard],
    loadComponent: async () =>
      (await import('@lib/console-shell-lockscreen')).ConsoleShellSignin,
  },
  {
    path: 'signin:lock',
    title: 'Locked session',
    canActivate: [lockedSessionGuard],
    loadComponent: async () =>
      (await import('@lib/console-shell-lockscreen')).ConsoleShellUnlock,
  },
  {
    path: 'lock',
    pathMatch: 'full',
    redirectTo: 'signin',
  },
  {
    path: 'examples',
    title: 'Examples',
    canActivate: [signedOutOnlyGuard],
    loadChildren: async () =>
      (await import('@pos/popover/playground')).posPopoverPlaygroundRoutes,
  },
  {
    path: 'console',
    title: 'Console',
    loadChildren: async () =>
      (await import('./shell-console.routes')).consoleRoutes,
  },
  {
    path: '**',
    redirectTo: 'console',
    pathMatch: 'full',
  },
];
