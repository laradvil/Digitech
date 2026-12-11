import {
  Component,
  computed,
  inject,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MatDialog,
  MatDialogModule,
  MAT_DIALOG_DATA,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { provideTranslocoScope } from '@jsverse/transloco';
import { LocalizationService } from '@lib/console-core';
import { AuthRepo, WorkspaceRepo } from '@lib/console-data-access';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import {
  MetricSummary,
  type MetricSummaryItem,
} from '@lib/console-ui-metric-summary';
import type { Workspace } from '@lib/console-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui-common';
import { firstValueFrom } from 'rxjs';

import {
  WorkspaceFormDialog,
  type WorkspaceFormDialogData,
} from './workspace-form-dialog';

@Component({
  selector: 'pos-workspace-management-page',
  standalone: true,
  templateUrl: './workspace-management-page.html',
  styleUrl: './workspace-management-page.css',
  providers: [provideTranslocoScope('shell')],
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MetricSummary,
    PageHeader,
    PosCyberSurfaceDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class WorkspaceManagementPage {
  protected readonly auth = inject(AuthRepo);
  protected readonly i18n = inject(LocalizationService);
  private readonly repo = inject(WorkspaceRepo);
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);

  protected readonly workspaces = signal<Workspace[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly feedback = signal<string | null>(null);
  protected readonly readyCount = computed(
    () =>
      this.workspaces().filter((workspace) => workspace.status === 'READY')
        .length,
  );
  protected readonly setupCount = computed(
    () =>
      this.workspaces().filter(
        (workspace) => workspace.status === 'SETUP_PENDING',
      ).length,
  );
  protected readonly summaryMetrics = computed<readonly MetricSummaryItem[]>(
    () => {
      const formatCount = (count: number): string =>
        this.i18n.formatNumber(count) ?? String(count);
      return [
        {
          label: this.i18n.t('shell.workspaces.metrics.total'),
          value: formatCount(this.workspaces().length),
          icon: 'domain',
          tone: 'kaya',
        },
        {
          label: this.i18n.t('shell.workspaces.metrics.ready'),
          value: formatCount(this.readyCount()),
          icon: 'verified',
          tone: 'yasha',
        },
        {
          label: this.i18n.t('shell.workspaces.metrics.setup'),
          value: formatCount(this.setupCount()),
          icon: 'hourglass_top',
          tone: 'radiance',
        },
      ];
    },
  );

  constructor() {
    void this.reload();
  }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.workspaces.set(await this.repo.list());
    } catch (error) {
      this.error.set(
        this.messageFor(error, this.i18n.t('shell.workspaces.loadFailed')),
      );
    } finally {
      this.loading.set(false);
    }
  }

  protected async createWorkspace(): Promise<void> {
    await this.openForm({ mode: 'create' });
  }

  protected async editWorkspace(workspace: Workspace): Promise<void> {
    await this.openForm({ mode: 'edit', workspace });
  }

  private async openForm(data: WorkspaceFormDialogData): Promise<void> {
    this.error.set(null);
    this.feedback.set(null);
    const ref = this.dialog.open(WorkspaceFormDialog, {
      data,
      viewContainerRef: this.viewContainerRef,
      width: 'min(92vw, 42rem)',
      maxHeight: 'calc(100dvh - 2rem)',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
    });
    const result = await firstValueFrom(ref.afterClosed());
    if (!result) return;

    if (result.kind === 'created') {
      this.feedback.set(
        this.i18n.t('shell.workspaces.created', {
          owner: result.setup.ownerHandle,
        }),
      );
      this.revealCode(result.setup.ownerHandle, result.setup.activationCode);
    } else {
      this.feedback.set(
        this.i18n.t('shell.workspaces.updated', {
          name: result.workspace.name,
        }),
      );
    }
    await this.reload();
  }

  protected async select(workspace: Workspace): Promise<void> {
    this.error.set(null);
    this.feedback.set(null);
    try {
      await this.auth.selectWorkspace(workspace.id);
      this.feedback.set(
        this.i18n.t('shell.workspaces.activeChanged', {
          name: workspace.name,
        }),
      );
    } catch (error) {
      this.error.set(
        this.messageFor(error, this.i18n.t('shell.workspaces.selectFailed')),
      );
    }
  }

  protected async reissue(workspace: Workspace): Promise<void> {
    this.error.set(null);
    this.feedback.set(null);
    try {
      const result = await this.repo.reissueOwnerActivation(workspace.id);
      this.feedback.set(
        this.i18n.t('shell.workspaces.codeReissued', {
          owner: result.ownerHandle,
        }),
      );
      this.revealCode(result.ownerHandle, result.activationCode);
    } catch (error) {
      this.error.set(
        this.messageFor(error, this.i18n.t('shell.workspaces.reissueFailed')),
      );
    }
  }

  private revealCode(handle: string, code: string): void {
    this.dialog.open(WorkspaceActivationCodeDialog, {
      data: { handle, code },
      viewContainerRef: this.viewContainerRef,
      width: 'min(92vw, 30rem)',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
    });
  }

  private messageFor(error: unknown, fallback: string): string {
    return error instanceof Error ? error.message : fallback;
  }
}

@Component({
  selector: 'pos-workspace-activation-code-dialog',
  standalone: true,
  styleUrl: './workspace-activation-code-dialog.css',
  providers: [provideTranslocoScope('shell')],
  imports: [DialogShell, MatButtonModule, MatDialogModule, MatIcon],
  template: `
    <pos-console-ui-dialog-shell
      tone="radiance"
      iconName="key"
      [headerTag]="i18n.t('shell.workspaces.activation.headerTag')"
      [dialogTitle]="i18n.t('shell.workspaces.activation.title')"
      [dialogSubtitle]="
        i18n.t('shell.workspaces.activation.subtitle', { handle: data.handle })
      "
      (closeDialog)="close()"
    >
      <div class="code-dialog">
        <code class="activation-code">{{ data.code }}</code>
        @if (copied()) {
          <p role="status" class="copy-status">
            {{ i18n.t('shell.workspaces.activation.copied') }}
          </p>
        } @else if (copyFailed()) {
          <p role="status" class="copy-status">
            {{ i18n.t('shell.workspaces.activation.copyFailed') }}
          </p>
        }
      </div>
      <mat-dialog-actions align="end">
        <button matButton type="button" (click)="copy()">
          <mat-icon>content_copy</mat-icon>
          {{ i18n.t('shell.workspaces.activation.copy') }}
        </button>
        <button matButton="filled" type="button" (click)="close()">
          {{ i18n.t('shell.workspaces.activation.done') }}
        </button>
      </mat-dialog-actions>
    </pos-console-ui-dialog-shell>
  `,
})
class WorkspaceActivationCodeDialog {
  private readonly dialogRef = inject(
    MatDialogRef<WorkspaceActivationCodeDialog>,
  );
  protected readonly data = inject<{ handle: string; code: string }>(
    MAT_DIALOG_DATA,
  );
  protected readonly i18n = inject(LocalizationService);
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  protected async copy(): Promise<void> {
    try {
      await globalThis.navigator.clipboard.writeText(this.data.code);
      this.copied.set(true);
      this.copyFailed.set(false);
    } catch {
      this.copied.set(false);
      this.copyFailed.set(true);
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }
}
