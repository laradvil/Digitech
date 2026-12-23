import {
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Router } from '@angular/router';
import {
  DEV_QUICK_LOGIN_STORAGE_KEY,
  Phase00AuthRepo,
} from '@console/data-access';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';

import { MockPhase00AuthRepo } from '../repos/mock-phase00-auth.repo';
import {
  MOCK_PHASE00_ADMIN_CREDENTIAL,
  MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL,
  MOCK_PHASE00_CASHIER_CREDENTIAL,
  MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL,
  MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL,
  MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL,
  MOCK_PHASE00_OWNER_CREDENTIAL,
  MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL,
  MOCK_PHASE00_PENDING_OWNER_CREDENTIAL,
  MOCK_PHASE00_TOTP_CODE,
} from '../seeds/phase00-auth';

interface QuickLoginAccount {
  readonly email: string;
  readonly password: string;
  readonly labelKey: string;
  readonly totpHint?: string;
}

/**
 * Dev-only floating testing panel (developer decision 2026-12-24).
 *
 * Rendered only when the dev mock data layer is active (registered
 * through the `DEV_TESTING_PANEL_REGISTRATION` token by
 * `provideConsoleDataAccessMock`, which production configs never call,
 * and self-gated on the mock Phase 00 repo). Provides:
 * - an ONLINE/OFFLINE toggle wired only to `MockPhase00AuthRepo.setOnline`
 *   (Phase 00 auth mock connectivity; retained sessions are untouched by
 *   the toggle itself, the mock's existing offline outcomes apply);
 * - a quick-login dropdown over the seeded Phase 00 accounts that
 *   prefills the sign-in form (single-use transient handoff, plus a TOTP
 *   hint for admin accounts) and navigates to `/auth/sign-in`.
 *
 * Credentials are the already-seeded fake dev credentials; nothing is
 * persisted beyond the single-use prefill consumed by the sign-in page.
 */
@Component({
  selector: 'pos-dev-testing-panel',
  templateUrl: './dev-testing.panel.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    TranslocoDirective,
  ],
})
export class DevTestingPanel {
  private readonly repo = inject(Phase00AuthRepo, { optional: true });
  private readonly router = inject(Router);

  /** Dev-mock gating: only the mock Phase 00 repo enables the panel. */
  protected readonly enabled = computed(
    () => this.repo instanceof MockPhase00AuthRepo,
  );

  protected readonly online = signal(true);
  protected readonly collapsed = signal(true);
  protected readonly selectedAccount = signal<QuickLoginAccount | null>(null);

  protected readonly accounts: readonly QuickLoginAccount[] = [
    {
      email: MOCK_PHASE00_ADMIN_CREDENTIAL.email,
      password: MOCK_PHASE00_ADMIN_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountAdmin',
      totpHint: MOCK_PHASE00_TOTP_CODE,
    },
    {
      email: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.email,
      password: MOCK_PHASE00_ADMIN_UNENROLLED_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountAdminUnenrolled',
      totpHint: MOCK_PHASE00_TOTP_CODE,
    },
    {
      email: MOCK_PHASE00_OWNER_CREDENTIAL.email,
      password: MOCK_PHASE00_OWNER_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountOwner',
    },
    {
      email: MOCK_PHASE00_CASHIER_CREDENTIAL.email,
      password: MOCK_PHASE00_CASHIER_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountCashier',
    },
    {
      email: MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.email,
      password: MOCK_PHASE00_HARBOR_OWNER_A_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountHarborOwnerA',
    },
    {
      email: MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.email,
      password: MOCK_PHASE00_HARBOR_OWNER_B_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountHarborOwnerB',
    },
    {
      email: MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL.email,
      password: MOCK_PHASE00_HARBOR_CASHIER_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountHarborCashier',
    },
    {
      email: MOCK_PHASE00_PENDING_OWNER_CREDENTIAL.email,
      password: MOCK_PHASE00_PENDING_OWNER_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountPendingOwner',
    },
    {
      email: MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL.email,
      password: MOCK_PHASE00_PENDING_CASHIER_CREDENTIAL.password,
      labelKey: 'shell.devTesting.accountPendingCashier',
    },
  ];

  constructor() {
    if (this.repo instanceof MockPhase00AuthRepo) {
      this.online.set(this.repo.isOnline);
    }
  }

  protected toggleCollapsed(): void {
    this.collapsed.update((collapsed) => !collapsed);
  }

  protected setOnline(online: boolean): void {
    if (!(this.repo instanceof MockPhase00AuthRepo)) return;
    this.repo.setOnline(online);
    this.online.set(online);
  }

  protected quickLogin(account: QuickLoginAccount | null): void {
    this.selectedAccount.set(null);
    if (!account) return;
    try {
      globalThis.sessionStorage?.setItem(
        DEV_QUICK_LOGIN_STORAGE_KEY,
        JSON.stringify({
          email: account.email,
          password: account.password,
          ...(account.totpHint ? { totpHint: account.totpHint } : {}),
        }),
      );
    } catch {
      // Storage unavailable: navigation still lands on sign-in empty.
    }
    // `reload` also fires a navigation when the tester is already on
    // /auth/sign-in (the natural place to use quick-login), so the
    // mounted page consumes the handoff instead of the navigation
    // being skipped as a same-URL no-op.
    void this.router.navigateByUrl('/auth/sign-in', {
      onSameUrlNavigation: 'reload',
    });
  }
}
