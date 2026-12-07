import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDialog, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { AuthRepo, WorkspaceRepo } from '@lib/console-data-access';
import type { Workspace } from '@lib/shared-domain';

@Component({
  selector: 'pos-workspace-management-page',
  standalone: true,
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatDialogModule],
  template: `
    <section class="mx-auto max-w-5xl space-y-6 p-6">
      <header><h1 class="text-3xl font-semibold">Workspaces</h1><p>Manage client workspaces and their initial owner access.</p></header>
      @if (auth.currentUser()?.role !== 'ADMIN') {
        <p role="alert">Global ADMIN access is required.</p>
      } @else {
        <form class="grid gap-3 rounded-xl border p-4 md:grid-cols-2" (ngSubmit)="save()">
          <h2 class="md:col-span-2 text-xl">{{ editing() ? 'Update workspace' : 'Create workspace with initial OWNER' }}</h2>
          <mat-form-field><mat-label>Workspace name</mat-label><input matInput required minlength="2" maxlength="64" name="name" [(ngModel)]="name"></mat-form-field>
          <mat-form-field><mat-label>Slug</mat-label><input matInput required minlength="2" maxlength="64" name="slug" [(ngModel)]="slug"></mat-form-field>
          @if (!editing()) {
            <mat-form-field><mat-label>Owner handle</mat-label><input matInput required minlength="2" maxlength="32" name="handle" [(ngModel)]="handle"></mat-form-field>
            <mat-form-field><mat-label>Owner display name</mat-label><input matInput required minlength="2" maxlength="32" name="displayName" [(ngModel)]="displayName"></mat-form-field>
            <mat-form-field class="md:col-span-2"><mat-label>Owner email</mat-label><input matInput required type="email" name="email" [(ngModel)]="email"></mat-form-field>
          }
          <div class="flex gap-2 md:col-span-2"><button matButton="filled" type="submit">{{ editing() ? 'Save changes' : 'Create workspace' }}</button>@if (editing()) { <button matButton type="button" (click)="cancelEdit()">Cancel</button> }</div>
        </form>
        @if (notice()) { <p role="status" class="rounded-lg border p-4">{{ notice() }}</p> }
        <div class="overflow-x-auto rounded-xl border"><table class="w-full text-left"><thead><tr><th class="p-3">Workspace</th><th class="p-3">Slug</th><th class="p-3">Status</th><th class="p-3">Active</th><th class="p-3">Actions</th></tr></thead><tbody>
          @for (workspace of workspaces(); track workspace.id) {
            <tr class="border-t"><td class="p-3">{{ workspace.name }}</td><td class="p-3">{{ workspace.slug }}</td><td class="p-3">{{ workspace.status === 'READY' ? 'Ready' : 'Setup pending' }}</td><td class="p-3">{{ auth.activeWorkspaceId() === workspace.id ? 'Selected' : '' }}</td><td class="flex flex-wrap gap-2 p-3"><button matButton type="button" (click)="select(workspace)">Select</button><button matButton type="button" (click)="edit(workspace)">Edit</button>@if (workspace.status === 'SETUP_PENDING') { <button matButton type="button" (click)="reissue(workspace)">Reissue OWNER code</button> }</td></tr>
          }
        </tbody></table></div>
      }
    </section>
  `,
})
export class WorkspaceManagementPage {
  protected readonly auth = inject(AuthRepo);
  private readonly repo = inject(WorkspaceRepo);
  private readonly dialog = inject(MatDialog);
  protected readonly workspaces = signal<Workspace[]>([]);
  protected readonly notice = signal('');
  protected readonly editing = signal<string | null>(null);
  protected name = '';
  protected slug = '';
  protected handle = '';
  protected displayName = '';
  protected email = '';

  constructor() { void this.reload(); }

  protected async reload(): Promise<void> {
    try { this.workspaces.set(await this.repo.list()); }
    catch (error) { this.notice.set(error instanceof Error ? error.message : 'Could not load workspaces.'); }
  }

  protected async save(): Promise<void> {
    try {
      if (this.editing()) {
        await this.repo.update(this.editing()!, { name: this.name, slug: this.slug });
        this.notice.set('Workspace updated.');
      } else {
        const result = await this.repo.createSetup({ name: this.name, slug: this.slug, owner: { handle: this.handle, displayName: this.displayName, email: this.email } });
        this.notice.set(`Workspace created. Initial OWNER: ${result.ownerHandle}.`);
        this.revealCode(result.ownerHandle, result.activationCode);
      }
      this.cancelEdit();
      await this.reload();
    } catch (error) { this.notice.set(error instanceof Error ? error.message : 'Workspace operation failed.'); }
  }

  protected edit(workspace: Workspace): void { this.editing.set(workspace.id); this.name = workspace.name; this.slug = workspace.slug; this.notice.set(''); }
  protected cancelEdit(): void { this.editing.set(null); this.name = ''; this.slug = ''; this.handle = ''; this.displayName = ''; this.email = ''; }
  protected async select(workspace: Workspace): Promise<void> {
    try { await this.auth.selectWorkspace(workspace.id); this.notice.set(`Active workspace: ${workspace.name}`); }
    catch (error) { this.notice.set(error instanceof Error ? error.message : 'Could not select workspace.'); }
  }
  protected async reissue(workspace: Workspace): Promise<void> {
    try { const result = await this.repo.reissueOwnerActivation(workspace.id); this.notice.set(`Activation code reissued for ${result.ownerHandle}.`); this.revealCode(result.ownerHandle, result.activationCode); }
    catch (error) { this.notice.set(error instanceof Error ? error.message : 'Could not reissue activation code.'); }
  }

  private revealCode(handle: string, code: string): void {
    this.dialog.open(WorkspaceActivationCodeDialog, {
      data: { handle, code },
      width: 'min(92vw, 30rem)',
      panelClass: 'pos-cyber-dialog',
    });
  }
}

@Component({
  selector: 'pos-workspace-activation-code-dialog',
  standalone: true,
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <h2 mat-dialog-title>Initial OWNER activation code</h2>
    <mat-dialog-content>
      <p>Share this one-time code with {{ data.handle }}. It expires in 24 hours.</p>
      <code class="my-4 block select-all rounded-lg border p-3 text-center text-xl">{{ data.code }}</code>
      @if (copied()) { <p role="status">Copied to clipboard.</p> }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" (click)="copy()">Copy code</button>
      <button matButton="filled" type="button" mat-dialog-close>Done</button>
    </mat-dialog-actions>
  `,
})
class WorkspaceActivationCodeDialog {
  protected readonly data = inject<{ handle: string; code: string }>(MAT_DIALOG_DATA);
  protected readonly copied = signal(false);
  protected async copy(): Promise<void> {
    try {
      await globalThis.navigator.clipboard.writeText(this.data.code);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }
}
