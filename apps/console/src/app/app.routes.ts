import { Routes } from '@angular/router';
import { lockedSessionGuard, signedOutOnlyGuard } from '@lib/console-data-access';

const fallbackRoute = 'terminal';

export const routes: Routes = [
  {
    path: '',
    children: [
      {
        path: 'signin',
        title: 'Sign in',
        canActivate: [signedOutOnlyGuard],
        loadComponent: async () =>
          (await import('@lib/console-feature-shell')).ShellLockscreen,
      },
      {
        path: 'signin:lock',
        title: 'Locked session',
        canActivate: [lockedSessionGuard],
        loadComponent: async () =>
          (await import('@lib/console-feature-shell')).ShellLockscreen,
      },
      { path: 'lock', pathMatch: 'full', redirectTo: 'signin' },
      {
        path: 'terminal',
        title: 'Terminal',
        loadChildren: async () =>
          (await import('./terminal.routes')).terminalRoutes,
      },
      {
        path: 'examples',
        title: 'Examples',
        canActivate: [signedOutOnlyGuard],
        loadChildren: async () =>
          (await import('@pos/popover/playground')).posPopoverPlaygroundRoutes,
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: fallbackRoute,
      },
      {
        path: '**',
        pathMatch: 'full',
        redirectTo: fallbackRoute,
      },
    ],
  },
];
