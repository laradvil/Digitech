import { Component } from '@angular/core';
import { EmptyState } from '@shared/ui-common';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';

/**
 * Placeholder for the `password-reset` route (`FRONTEND-SCREENS.md` §3.5).
 * The reset request/landing flow is a separate task; this route exists so
 * the sign-in recovery link can navigate here.
 */
@Component({
  selector: 'pos-console-feature-auth-password-reset-page',
  providers: [provideTranslocoScope('shell')],
  imports: [EmptyState, TranslocoDirective],
  template: `
    <ng-container *transloco="let t; scope: 'shell'">
      <main
        class="bg-surface text-on-surface flex min-h-dvh items-center justify-center px-4 py-8"
      >
        <div class="flex w-full max-w-md flex-col gap-4">
          <pos-empty-state
            icon="mail"
            [title]="t('shell.auth.phase00PasswordReset.title')"
            [description]="t('shell.auth.phase00PasswordReset.description')"
          />
        </div>
      </main>
    </ng-container>
  `,
})
export class PasswordResetPage {}
