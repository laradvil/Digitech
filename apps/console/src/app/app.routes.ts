import { Routes } from '@angular/router';
import { guestOnlyGuard, provideConsoleData } from '@lib/console-data-access';

const fallbackRoute = 'terminal';

export const routes: Routes = [
  {
    path: '',
    providers: [
      provideConsoleData({
        mode: 'mock',
        latencyMs: 250,
        initialUserId: 'u-owner-1',
      }),
    ],
    children: [
      {
        path: 'examples',
        title: 'Examples',
        loadChildren: async () => {
          return (await import('@lib/console-feature-examples'))
            .consoleFeatureExamplesRoutes;
        },
      },
      {
        path: 'lock',
        title: 'Locked session',
        canActivate: [guestOnlyGuard],
        loadComponent: async () =>
          (await import('@lib/console-feature-shell')).ShellLockscreen,
      },
      {
        path: 'terminal',
        title: 'Terminal',
        loadChildren: async () =>
          (await import('./terminal.routes')).terminalRoutes,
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
