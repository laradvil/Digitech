import {
  Component,
  inject,
  input,
  model,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatTooltip } from '@angular/material/tooltip';
import { LocalizationService } from '@lib/console-core';
import { PosIcon } from '@lib/console-domain';
import {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import {
  IconPickerDialog,
  type IconPickerDialogData,
} from '@lib/console-ui-icon-picker-dialog';

@Component({
  selector: 'pos-console-ui-icon-select-input',
  templateUrl: './icon-select-input.html',
  styleUrl: './icon-select-input.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatButton, MatIconButton, MatIcon, MatTooltip],
})
export class IconSelectInput {
  protected readonly dialog = inject(MatDialog);
  protected readonly i18n = inject(LocalizationService);
  readonly title = input(this.i18n.t('console.categories.icon'));
  readonly iconOptions = input.required<PosIcon[]>();
  readonly selectedIcon = model<string>('');
  readonly valueDistinct = output<string>();
  readonly add = output<PosIcon>();
  readonly remove = output<string>();

  addIcon(): void {
    const ref = this.dialog.open<
      IconPickerDialog,
      IconPickerDialogData,
      PosIcon | null
    >(IconPickerDialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data: {
        dialogTitle: this.i18n.t('console.iconPicker.title'),
        iconName: 'local_drink',
      },
    });
    ref.afterClosed().subscribe((iconName) => {
      if (iconName) {
        this.add.emit(iconName);
        this.selectedIcon.set(iconName);
      }
    });
  }

  removeIcon(hex: string): void {
    const data: ConfirmDialogData = {
      title: this.i18n.t('console.categories.deleteTitle'),
      subtitle: this.i18n.t('console.categories.removeIconSubtitle'),
      message: this.i18n.t('console.categories.removeIconMessage'),
      confirmText: this.i18n.t('console.categories.deleteConfirm'),
      cancelText: this.i18n.t('console.categories.deleteCancel'),
      tone: 'danger',
    };
    const ref = this.dialog.open<
      ConfirmationDialog,
      ConfirmDialogData,
      boolean
    >(ConfirmationDialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data,
    });
    ref.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.remove.emit(hex);
      }
    });
  }

  constructor() {
    this.selectedIcon.subscribe((v) => {
      this.valueDistinct.emit(v);
    });
  }
}
