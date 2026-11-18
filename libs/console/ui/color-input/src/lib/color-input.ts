import { Component, inject, input, model, output, ViewEncapsulation } from "@angular/core";
import { MatButton, MatIconButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatIcon } from "@angular/material/icon";
import { MatTooltip } from "@angular/material/tooltip";
import { ColorPickerDialog, ColorPickerDialogData } from "@lib/console-ui-color-picker-dialog";
import { ConfirmationDialog, ConfirmDialogData } from "@lib/console-ui-confirmation-dialog";
import { ColorPreset } from "@lib/shared-domain";

@Component({
  selector: "pos-console-ui-color-input",
  templateUrl: "./color-input.html",
  styleUrl: "./color-input.css",
  encapsulation: ViewEncapsulation.None,
  imports: [MatButton, MatIconButton, MatIcon, MatTooltip],
})
export class ColorInput {
  protected readonly dialog = inject(MatDialog);
  readonly title = input("Accent Color");
  readonly colorOptions = input.required<ColorPreset[]>();
  readonly selectedColor = model<string>("");
  readonly valueDistinct = output<string>();
  readonly add = output<ColorPreset>();
  readonly remove = output<string>();

  addColor(): void {
    const ref = this.dialog.open<ColorPickerDialog, ColorPickerDialogData, ColorPreset | null>(
      ColorPickerDialog,
      {
        width: "480px",
        maxWidth: "96vw",
        panelClass: "pos-cyber-dialog",
        backdropClass: "pos-dialog-backdrop-blur",
        data: {
          dialogTitle: "Pick Your Color",
          color: {
            name: "fufu",
            hex: "#FFFFFF",
          },
        },
      },
    );
    ref.afterClosed().subscribe((color) => {
      if (color) {
        this.add.emit(color);
        this.selectedColor.set(color.hex);
      }
    });
  }

  removeColor(hex: string): void {
    const data: ConfirmDialogData = {
      title: "Confirm Removal",
      subtitle: "Remove category color",
      message:
        "Are you sure to remove this color? This action can't be undone, proceed with caution.",
      confirmText: "Yes, confirm",
      cancelText: "Cancel",
      tone: "danger",
    };
    const ref = this.dialog.open<ConfirmationDialog, ConfirmDialogData, boolean>(
      ConfirmationDialog,
      {
        width: "480px",
        maxWidth: "96vw",
        panelClass: "pos-cyber-dialog",
        backdropClass: "pos-dialog-backdrop-blur",
        data,
      },
    );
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
