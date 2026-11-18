import { CommonModule } from '@angular/common';
import {
  Component,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';

type DialogShellTone = 'danger' | 'warning' | 'info';

const stringOrNull = (v: unknown) => {
  return typeof v === 'string' ? v : null;
};

@Component({
  selector: 'pos-console-ui-dialog-shell',
  templateUrl: './dialog-shell.html',
  styleUrl: './dialog-shell.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatIconButton, MatIcon, CommonModule],
})
export class DialogShell {
  readonly tone = model<DialogShellTone>('info');
  readonly dialogTitle = input.required<string>();
  readonly headerTag = input<string | null>(null, { transform: stringOrNull });
  readonly iconName = input<string | null>(null, { transform: stringOrNull });
  readonly dialogSubtitle = input<string | null>(null, {
    transform: stringOrNull,
  });

  readonly closeDialog = output<void>();
}
