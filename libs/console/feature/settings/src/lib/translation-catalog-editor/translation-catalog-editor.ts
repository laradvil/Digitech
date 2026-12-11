import {
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { provideTranslocoScope, TranslocoDirective } from '@jsverse/transloco';
import { LocalizationService, NotificationService } from '@lib/console-core';
import { TranslationCatalogRepo } from '@lib/console-data-access';
import type { ConfirmDialogData } from '@lib/console-ui-confirmation-dialog';
import { ConfirmationDialog } from '@lib/console-ui-confirmation-dialog';
import { SimpleTabs, type TabOptions } from '@lib/console-ui-simple-tabs';
import {
  TranslationCatalogDataSchema,
  TranslationCatalogHistoryEvent,
  TranslationCatalogLocale,
  TranslationCatalogScope,
  TRANSLATION_CATALOG_LOCALES,
  TRANSLATION_CATALOG_SCOPES,
} from '@lib/console-domain';
import { firstValueFrom } from 'rxjs';
import { PosCyberSurfaceDirective } from '@lib/shared-ui-common';

interface CatalogOption {
  readonly value: TranslationCatalogScope;
  readonly label: string;
}

type CatalogPanel = 'editor' | 'history';

@Component({
  selector: 'pos-console-settings-translation-catalog-editor',
  templateUrl: './translation-catalog-editor.html',
  providers: [provideTranslocoScope('settings')],
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    PosCyberSurfaceDirective,
    SimpleTabs,
    TranslocoDirective,
  ],
})
export class TranslationCatalogEditor {
  protected readonly i18n = inject(LocalizationService);
  private readonly notify = inject(NotificationService);
  private readonly catalogs = inject(TranslationCatalogRepo);
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);

  protected readonly scope = signal<TranslationCatalogScope>('orders');
  protected readonly locale = signal<TranslationCatalogLocale>('en');
  protected readonly activePanel = signal<CatalogPanel>('editor');
  protected readonly draftJson = signal('');
  protected readonly history = signal<readonly TranslationCatalogHistoryEvent[]>(
    [],
  );
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly hasDraft = signal(false);
  protected readonly error = signal<string | null>(null);
  private loadVersion = 0;

  protected readonly scopeOptions = computed<readonly CatalogOption[]>(() =>
    TRANSLATION_CATALOG_SCOPES.map((value) => ({
      value,
      label: this.i18n.t(`settings.translationCatalogEditor.scopes.${value}`),
    })),
  );
  protected readonly localeOptions = TRANSLATION_CATALOG_LOCALES;
  protected readonly panelOptions = computed<TabOptions<CatalogPanel>>(() => [
    {
      label: this.i18n.t('settings.translationCatalogEditor.editorTab'),
      icon: 'translate',
      value: 'editor',
    },
    {
      label: this.i18n.t('settings.translationCatalogEditor.history'),
      icon: 'history',
      value: 'history',
    },
  ]);

  constructor() {
    effect(() => {
      const scope = this.scope();
      const locale = this.locale();
      const version = ++this.loadVersion;
      void this.loadCatalog(scope, locale, version);
    });
  }

  protected async saveDraft(): Promise<void> {
    const values = this.parseDraft();
    if (!values) return;
    this.saving.set(true);
    try {
      await this.catalogs.saveDraft({
        scope: this.scope(),
        locale: this.locale(),
        values,
      });
      this.notify.success(
        this.i18n.t('settings.translationCatalogEditor.draftSaved'),
      );
      await this.loadCatalog(this.scope(), this.locale(), ++this.loadVersion);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async publish(): Promise<void> {
    this.saving.set(true);
    try {
      await this.catalogs.publish(this.scope(), this.locale());
      this.i18n.refreshCatalogs();
      this.notify.success(
        this.i18n.t('settings.translationCatalogEditor.published'),
      );
      await this.loadCatalog(this.scope(), this.locale(), ++this.loadVersion);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected async resetToDefault(): Promise<void> {
    const confirmed = await this.confirmReset();
    if (!confirmed) return;
    this.saving.set(true);
    try {
      await this.catalogs.resetToDefault(this.scope(), this.locale());
      this.i18n.refreshCatalogs();
      this.notify.success(
        this.i18n.t('settings.translationCatalogEditor.reset'),
      );
      await this.loadCatalog(this.scope(), this.locale(), ++this.loadVersion);
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.saving.set(false);
    }
  }

  protected onDraftInput(value: string): void {
    this.draftJson.set(value);
    this.error.set(null);
  }

  private async loadCatalog(
    scope: TranslationCatalogScope,
    locale: TranslationCatalogLocale,
    version: number,
  ): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [defaults, saved, history] = await Promise.all([
        this.catalogs.getBundledDefaults(scope, locale),
        this.catalogs.getForManagement(scope, locale),
        this.catalogs.listHistory({ scope, locale }),
      ]);
      if (version !== this.loadVersion) return;
      this.draftJson.set(
        JSON.stringify(saved?.draft ?? saved?.published ?? defaults, null, 2),
      );
      this.hasDraft.set(saved?.draft !== null && saved?.draft !== undefined);
      this.history.set(history);
    } catch (error) {
      if (version !== this.loadVersion) return;
      this.error.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('settings.translationCatalogEditor.loadFailed'),
      );
      this.history.set([]);
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }

  private parseDraft() {
    try {
      const parsed: unknown = JSON.parse(this.draftJson());
      return TranslationCatalogDataSchema.parse(parsed);
    } catch {
      this.notify.error(
        this.i18n.t('settings.translationCatalogEditor.invalidJson'),
      );
      return null;
    }
  }

  private async confirmReset(): Promise<boolean> {
    const ref = this.dialog.open<ConfirmationDialog, ConfirmDialogData, boolean>(
      ConfirmationDialog,
      {
        viewContainerRef: this.viewContainerRef,
        data: {
          title: this.i18n.t(
            'settings.translationCatalogEditor.resetConfirmTitle',
          ),
          subtitle: `${this.scope()} · ${this.locale()}`,
          message: this.i18n.t(
            'settings.translationCatalogEditor.resetConfirmMessage',
          ),
          confirmText: this.i18n.t(
            'settings.translationCatalogEditor.resetConfirm',
          ),
          cancelText: this.i18n.t('settings.translationCatalogEditor.cancel'),
          tone: 'warning',
        },
      },
    );
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
