import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { Router } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { AuthRepo } from '@lib/console-data-access';
import { PosCyberSurfaceDirective } from '@lib/shared-ui-common';

@Component({
  selector: 'pos-console-feature-fallback-no-destination-page',
  providers: [provideTranslocoScope('shell')],
  imports: [
    MatIcon,
    MatButtonModule,
    PosCyberSurfaceDirective,
    TranslocoDirective,
  ],
  template: `
    <section
      *transloco="let t; scope: 'shell'"
      posCyberSurface="card"
      class="mx-auto flex max-w-2xl flex-col items-center gap-4 p-6 text-center sm:p-10"
    >
      <mat-icon class="text-primary size-12! text-5xl!">explore_off</mat-icon>
      <div class="flex flex-col items-center gap-1">
        <h1 class="type-title m-0">{{ t('shell.noDestination.title') }}</h1>
        <p class="type-body text-on-surface-variant">
          {{ t('shell.noDestination.description') }}
        </p>
      </div>
      <button type="button" matButton="filled" (click)="signOut()">
        <mat-icon>logout</mat-icon>
        <span>{{ t('shell.auth.signOut') }}</span>
      </button>
    </section>
  `,
})
export class FallbackNoDestinationPage {
  private readonly auth = inject(AuthRepo);
  private readonly router = inject(Router);

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigateByUrl('/signin');
  }
}
