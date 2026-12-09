import { Component, computed, input, model, output } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { PosTone, PosToneDirective, StatusBadge } from '@lib/shared-ui-common';

export type DialogShellTone = 'danger' | 'warning' | 'info' | PosTone;

const stringOrNull = (v: unknown) => {
  return typeof v === 'string' ? v : null;
};

function mapToneToSemantic(tone: DialogShellTone): PosTone {
  switch (tone) {
    case 'danger':
      return 'dagon';
    case 'warning':
      return 'radiance';
    case 'info':
      return 'kaya';
    default:
      return tone;
  }
}

@Component({
  selector: 'pos-console-ui-dialog-shell',
  templateUrl: './dialog-shell.html',
  styleUrl: './dialog-shell.css',
  imports: [MatIconButton, MatIcon, PosToneDirective, StatusBadge],
})
export class DialogShell {
  readonly tone = model<DialogShellTone>('info');
  readonly dialogTitle = input.required<string>();
  readonly closeLabel = input('Close dialog');
  readonly headerTag = input<string | null>(null, { transform: stringOrNull });
  readonly iconName = input<string | null>(null, { transform: stringOrNull });
  readonly dialogSubtitle = input<string | null>(null, {
    transform: stringOrNull,
  });

  readonly closeDialog = output<void>();

  protected readonly resolvedTone = computed<PosTone>(() =>
    mapToneToSemantic(this.tone()),
  );
}
