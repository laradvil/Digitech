import type { Routes } from '@angular/router';

import {
  activeSessionGuard,
  mfaPendingGuard,
  roleGuard,
  signedOutOnlyGuard,
} from '@console/data-access';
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
        path: 'activation',
        title: 'Activate account',
        canActivate: [signedOutOnlyGuard],
        loadComponent: async () =>
          (await import('./activation/activation.page')).ActivationPage,
      },
      {
        path: 'bootstrap',
        title: 'Bootstrap admin',
        canActivate: [signedOutOnlyGuard],
        loadComponent: async () =>
          (await import('./bootstrap/bootstrap.page')).BootstrapPage,
      },
      {
        path: 'password-reset',
        title: 'Password reset',
        loadComponent: async () =>
          (await import('./password-reset/password-reset.page'))
            .PasswordResetPage,
      },
      {
        path: 'change-password',
        title: 'Change password',
        canActivate: [activeSessionGuard],
        loadComponent: async () =>
          (await import('./password-reset/change-password.page'))
            .ChangePasswordPage,
      },
      {
        path: 'admin-password-reset',
        title: 'Admin password reset',
        canActivate: [roleGuard('users:manage')],
        loadComponent: async () =>
          (await import('./password-reset/admin-password-reset.page'))
            .AdminPasswordResetPage,
      },
      { path: '', pathMatch: 'full', redirectTo: 'sign-in' },
    ],
  },
];
