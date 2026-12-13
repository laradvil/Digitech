import { Routes } from '@angular/router';
import {
  lockedSessionGuard,
  signedOutOnlyGuard,
} from '@console/data-access';

export const shellRoutes: Routes = [
  {
    path: 'signin/activate',
    title: 'Activate account',
    canActivate: [signedOutOnlyGuard],
    loadComponent: async () =>
      (await import('@console/feature-lockscreen'))
        .ConsoleLockscreenActivatePage,
  },
  {
    path: 'signin',
    title: 'Sign in',
    canActivate: [signedOutOnlyGuard],
    loadComponent: async () =>
      (await import('@console/feature-lockscreen')).ConsoleLockscreenSigninPage,
  },
  {
    path: 'signin:lock',
    title: 'Locked session',
    canActivate: [lockedSessionGuard],
    loadComponent: async () =>
      (await import('@console/feature-lockscreen')).ConsoleLockscreenPage,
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
      (await import('./shell-console.routes')).shellConsoleRoutes,
  },
  {
    path: '**',
    redirectTo: 'console',
    pathMatch: 'full',
  },
];
