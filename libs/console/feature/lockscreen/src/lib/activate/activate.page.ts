import { Component, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router, RouterLink } from '@angular/router';
import { LocalizationService, ThemeService } from '@console/core';
import {
  AuthRepo,
  ConsoleTranslationCatalog,
  RoleAccessService,
} from '@console/data-access';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@console/domain';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';

import { applyCachedAppearance } from '../cached-appearance';
import { enterConsole } from '../enter-console';

@Component({
  selector: 'pos-console-feature-lockscreen-activate-page',
  templateUrl: './activate.page.html',
  providers: [provideTranslocoScope('shell')],
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    RouterLink,
    TranslocoDirective,
  ],
})
export class ConsoleLockscreenActivatePage {
  protected readonly i18n = inject(LocalizationService);
  private readonly auth = inject(AuthRepo);
  private readonly router = inject(Router);
  private readonly access = inject(RoleAccessService);
  private readonly theme = inject(ThemeService);
  private readonly workspaceCatalogs = inject(ConsoleTranslationCatalog);

  protected readonly identifier = signal('');
  protected readonly activationCode = signal('');
  protected readonly password = signal('');
  protected readonly passwordVisible = signal(false);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  constructor() {
    applyCachedAppearance(this.auth, this.theme);
    effect(() => {
      const language = this.i18n.language();
      this.i18n.catalogRevision();
      void this.workspaceCatalogs.refresh(null, null, language);
    });
  }

  protected async activate(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.submitting() || !this.canActivate()) return;

    this.error.set(null);
    this.submitting.set(true);
    try {
      await this.auth.activateWithPassword({
        identifier: this.identifier(),
        activationCode: this.activationCode(),
        password: this.password(),
      });
      if (!this.auth.currentUser()) {
        throw new Error('Activation did not provide an active user.');
      }
    } catch {
      this.error.set(this.i18n.t('shell.auth.activationFailed'));
      return;
    } finally {
      this.submitting.set(false);
    }
    await enterConsole(this.router, this.access.landingRoute());
  }

  protected canActivate(): boolean {
    return (
      this.identifier().trim().length >= 2 &&
      this.activationCode().trim().length >= 6 &&
      this.password().trim().length >= PASSWORD_MIN_LENGTH &&
      this.password().trim().length <= PASSWORD_MAX_LENGTH
    );
  }

  protected hasIdentifierError(): boolean {
    const value = this.identifier().trim();
    return value.length > 0 && value.length < 2;
  }

  protected hasActivationCodeError(): boolean {
    const value = this.activationCode().trim();
    return value.length > 0 && value.length < 6;
  }

  protected hasPasswordError(): boolean {
    const value = this.password().trim();
    return (
      value.length > 0 &&
      (value.length < PASSWORD_MIN_LENGTH || value.length > PASSWORD_MAX_LENGTH)
    );
  }

  protected togglePasswordVisibility(): void {
    this.passwordVisible.update((visible) => !visible);
  }

  protected clearError(): void {
    this.error.set(null);
  }
}
