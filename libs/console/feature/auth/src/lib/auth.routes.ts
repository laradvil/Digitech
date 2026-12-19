import type { Routes } from '@angular/router';

import { mfaPendingGuard, signedOutOnlyGuard } from '@console/data-access';
import { signInEntryGuard } from './sign-in-entry.guard';

export const authRoutes: Routes = [
  {
    path: '',
    children: [
      {
        path: 'sign-in',
        title: 'Sign in',
        canActivate: [signInEntryGuard, signedOutOnlyGuard],
        loadComponent: async () =>
          (await import('./sign-in/sign-in.page')).SignInPage,
      },
      {
        path: 'admin-mfa',
        title: 'Admin second factor',
        canActivate: [mfaPendingGuard],
        loadComponent: async () =>
          (await import('./admin-mfa/admin-mfa-pending.page'))
            .AdminMfaPendingPage,
      },
      {
        path: 'password-reset',
        title: 'Password reset',
        loadComponent: async () =>
          (await import('./password-reset/password-reset.page'))
            .PasswordResetPage,
      },
      { path: '', pathMatch: 'full', redirectTo: 'sign-in' },
    ],
  },
];
