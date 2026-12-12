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
import { ColorPreset } from '@lib/console-domain';
import {
  ColorPickerDialog,
  ColorPickerDialogData,
} from '@lib/console-ui-color-picker-dialog';
import {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';

@Component({
  selector: 'pos-console-ui-color-input',
  templateUrl: './color-input.html',
  styleUrl: './color-input.css',
  encapsulation: ViewEncapsulation.None,
  imports: [MatButton, MatIconButton, MatIcon, MatTooltip],
})
export class ColorInput {
  protected readonly dialog = inject(MatDialog);
  protected readonly i18n = inject(LocalizationService);
  readonly title = input(this.i18n.t('console.categories.accentColor'));
  readonly colorOptions = input.required<ColorPreset[]>();
  readonly selectedColor = model<string>('');
  readonly valueDistinct = output<string>();
  readonly add = output<ColorPreset>();
  readonly remove = output<string>();

  addColor(): void {
    const ref = this.dialog.open<
      ColorPickerDialog,
      ColorPickerDialogData,
      ColorPreset | null
    >(ColorPickerDialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data: {
        dialogTitle: this.i18n.t('console.colorPicker.title'),
        color: {
          name: 'fufu',
          hex: '#FFFFFF',
        },
      },
    });
    ref.afterClosed().subscribe((color) => {
      if (color) {
        this.add.emit(color);
        this.selectedColor.set(color.hex);
      }
    });
  }

  removeColor(hex: string): void {
    const data: ConfirmDialogData = {
      title: this.i18n.t('console.categories.deleteTitle'),
      subtitle: this.i18n.t('console.categories.removeColorSubtitle'),
      message: this.i18n.t('console.categories.removeColorMessage'),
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
    this.selectedColor.subscribe((v) => {
      this.valueDistinct.emit(v);
    });
  }
}
