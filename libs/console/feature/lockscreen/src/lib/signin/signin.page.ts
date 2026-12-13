import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LocalizationService, ThemeService } from '@lib/console-core';
import {
  AuthRepo,
  ConsoleTranslationCatalog,
  QA_ACCOUNTS_CONFIG,
  RoleAccessService,
} from '@lib/console-data-access';

import { applyCachedAppearance } from '../cached-appearance';
import { enterConsole } from '../enter-console';

@Component({
  selector: 'pos-console-feature-lockscreen-signin-page',
  templateUrl: './signin.page.html',
  styleUrl: './signin.page.css',
  providers: [provideTranslocoScope('shell')],
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatMenuModule,
    MatProgressBarModule,
    RouterLink,
    TranslocoDirective,
  ],
})
export class ConsoleLockscreenSigninPage {
  protected readonly i18n = inject(LocalizationService);
  private readonly auth = inject(AuthRepo);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly access = inject(RoleAccessService);
  private readonly theme = inject(ThemeService);
  private readonly qaAccountsConfig = inject(QA_ACCOUNTS_CONFIG);
  private readonly workspaceCatalogs = inject(ConsoleTranslationCatalog);

  protected readonly identifier = signal('');
  protected readonly pin = signal('');
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly cooldownMessage = signal<string | null>(null);
  protected readonly devQaAccounts = computed(() =>
    this.qaAccountsConfig.enabled ? this.qaAccountsConfig.accounts : [],
  );

  constructor() {
    applyCachedAppearance(this.auth, this.theme);
    effect(() => {
      const language = this.i18n.language();
      this.i18n.catalogRevision();
      void this.workspaceCatalogs.refresh(null, null, language);
    });
  }

  protected async signIn(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitting() || !this.canSignIn()) return;

    this.clearError();
    this.submitting.set(true);
    try {
      await this.auth.signInWithPin({
        identifier: this.identifier(),
        pin: this.pin(),
      });
      if (!this.auth.currentUser()) {
        throw new Error('Authentication did not provide an active user.');
      }
      await enterConsole(this.router, this.access.landingRoute());
    } catch {
      if (this.auth.currentUser()) {
        this.error.set(this.i18n.t('shell.lockscreen.unlockFailed'));
      } else {
        const cooldown = await this.auth
          .getPinCooldownState(this.identifier())
          .catch(() => null);
        if (cooldown?.isLockedOut) {
          this.cooldownMessage.set(this.i18n.t('shell.auth.cooldown'));
        } else {
          this.error.set(this.i18n.t('shell.auth.invalidCredentials'));
        }
      }
    } finally {
      if (!this.destroyRef.destroyed) this.submitting.set(false);
    }
  }

  protected canSignIn(): boolean {
    return this.identifier().trim().length >= 2 && /^\d{6}$/.test(this.pin());
  }

  protected hasIdentifierError(): boolean {
    const value = this.identifier().trim();
    return value.length > 0 && value.length < 2;
  }

  protected hasPinError(): boolean {
    const value = this.pin();
    return value.length > 0 && !/^\d{6}$/.test(value);
  }

  protected useDevQaAccount(identifier: string, pin: string): void {
    this.identifier.set(identifier);
    this.pin.set(pin);
    this.clearError();
  }

  protected clearError(): void {
    this.error.set(null);
    this.cooldownMessage.set(null);
  }
}
