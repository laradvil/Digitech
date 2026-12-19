import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';

import { AuthSessionStore } from '@console/data-access';

/**
 * Renders the sign-in route only for `UNAUTHENTICATED`, `EXPIRED`,
 * `REVOKED` (or no session yet). A verified `ACTIVE` session belongs in the
 * console and an `MFA_PENDING` session belongs on `admin-mfa`
 * (`FRONTEND-STATE-MACHINE.md` §2, `AUTHZ-01`).
 */
export const signInEntryGuard: CanActivateFn = () => {
  const store = inject(AuthSessionStore);
  const router = inject(Router);

  switch (store.session()?.status) {
    case 'ACTIVE':
      return router.parseUrl('/console');
    case 'MFA_PENDING':
      return router.parseUrl('/auth/admin-mfa');
    case 'LOCKED':
      return router.parseUrl('/signin:lock');
    default:
      return true;
  }
};
