import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { Router } from '@angular/router';
import { AuthSessionStore, Phase00AuthRepo } from '@console/data-access';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { EmptyState } from '@shared/ui-common';

/**
 * Landing for a `MFA_PENDING` session after sign-in. The full TOTP
 * challenge/enrollment screen (`FRONTEND-SCREENS.md` §3.2) is a separate
 * task; this placeholder only keeps the `MFA_PENDING` → `admin-mfa`
 * transition from §3.1 landing somewhere meaningful and offers the
 * explicit exit.
 */
@Component({
  selector: 'pos-console-feature-auth-admin-mfa-page',
  providers: [provideTranslocoScope('shell')],
  imports: [EmptyState, MatButtonModule, TranslocoDirective],
  template: `
    <ng-container *transloco="let t; scope: 'shell'">
      <main
        class="bg-surface text-on-surface flex min-h-dvh items-center justify-center px-4 py-8"
      >
        <div class="flex w-full max-w-md flex-col gap-4">
          <pos-empty-state
            icon="verified_user"
            tone="yasha"
            [title]="t('shell.auth.phase00SignIn.mfaPendingTitle')"
            [description]="t('shell.auth.phase00SignIn.mfaPendingDescription')"
          />
          <button type="button" matButton="text" (click)="cancel()">
            {{ t('shell.auth.phase00SignIn.backToSignIn') }}
          </button>
        </div>
      </main>
    </ng-container>
  `,
})
export class AdminMfaPendingPage {
  private readonly auth = inject(Phase00AuthRepo);
  private readonly store = inject(AuthSessionStore);
  private readonly router = inject(Router);

  protected async cancel(): Promise<void> {
    const session = this.store.session();
    if (session?.status === 'MFA_PENDING') {
      await this.auth
        .signOut({
          sessionId: session.id,
          idempotencyKey: crypto.randomUUID(),
        })
        .catch(() => undefined);
    }
    this.store.clear();
    await this.router.navigateByUrl('/auth/sign-in');
  }
}
