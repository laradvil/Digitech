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
import { AuthRepo, WorkspaceRepo } from '@lib/console-data-access';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import type { Workspace } from '@lib/shared-domain';
import {
  EmptyState,
  LoadingState,
  PageHeader,
  PosCyberSurfaceDirective,
  PosToneDirective,
  StatusBadge,
} from '@lib/shared-ui';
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
  imports: [
    EmptyState,
    LoadingState,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    PageHeader,
    PosCyberSurfaceDirective,
    PosToneDirective,
    StatusBadge,
  ],
})
export class WorkspaceManagementPage {
  protected readonly auth = inject(AuthRepo);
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

  constructor() {
    void this.reload();
  }

  protected async reload(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.workspaces.set(await this.repo.list());
    } catch (error) {
      this.error.set(this.messageFor(error, 'Could not load workspaces.'));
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
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
    });
    const result = await firstValueFrom(ref.afterClosed());
    if (!result) return;

    if (result.kind === 'created') {
      this.feedback.set(
        `Workspace initialized for ${result.setup.ownerHandle}.`,
      );
      this.revealCode(result.setup.ownerHandle, result.setup.activationCode);
    } else {
      this.feedback.set(
        `Workspace profile updated for ${result.workspace.name}.`,
      );
    }
    await this.reload();
  }

  protected async select(workspace: Workspace): Promise<void> {
    this.error.set(null);
    this.feedback.set(null);
    try {
      await this.auth.selectWorkspace(workspace.id);
      this.feedback.set(`Active workspace changed to ${workspace.name}.`);
    } catch (error) {
      this.error.set(this.messageFor(error, 'Could not select workspace.'));
    }
  }

  protected async reissue(workspace: Workspace): Promise<void> {
    this.error.set(null);
    this.feedback.set(null);
    try {
      const result = await this.repo.reissueOwnerActivation(workspace.id);
      this.feedback.set(`Activation code reissued for ${result.ownerHandle}.`);
      this.revealCode(result.ownerHandle, result.activationCode);
    } catch (error) {
      this.error.set(
        this.messageFor(error, 'Could not reissue activation code.'),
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
  imports: [DialogShell, MatButtonModule, MatDialogModule, MatIcon],
  template: `
    <pos-console-ui-dialog-shell
      tone="radiance"
      iconName="key"
      headerTag="ONE-TIME CODE · 24 HOURS"
      dialogTitle="Initial OWNER activation code"
      [dialogSubtitle]="'Share this code directly with ' + data.handle + '.'"
      (closeDialog)="close()"
    >
      <div class="code-dialog">
        <code class="activation-code">{{ data.code }}</code>
        @if (copied()) {
          <p role="status" class="copy-status">Code copied to clipboard.</p>
        } @else if (copyFailed()) {
          <p role="status" class="copy-status">
            Clipboard unavailable. Select and copy the code above.
          </p>
        }
      </div>
      <mat-dialog-actions align="end">
        <button matButton type="button" (click)="copy()">
          <mat-icon>content_copy</mat-icon>
          Copy code
        </button>
        <button matButton="filled" type="button" (click)="close()">Done</button>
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
