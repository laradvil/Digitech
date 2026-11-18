import { Component, inject, model, output, ViewEncapsulation } from "@angular/core";
import { MatButton } from "@angular/material/button";
import { MatDialog } from "@angular/material/dialog";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIcon } from "@angular/material/icon";
import { MatInputModule } from "@angular/material/input";
import { MatTooltip } from "@angular/material/tooltip";
import { ConfirmationDialog, ConfirmDialogData } from "@lib/console-ui-confirmation-dialog";
import { SingleInputDialog, SingleInputDialogData } from "@lib/console-ui-single-input-dialog";
import { ImagePreset } from "@lib/shared-domain";

@Component({
  selector: "pos-console-ui-image-select-input",
  templateUrl: "./image-select-input.html",
  styleUrl: "./image-select-input.css",
  encapsulation: ViewEncapsulation.None,
  imports: [MatButton, MatIcon, MatTooltip, MatFormFieldModule, MatInputModule],
})
export class ImageSelectInput {
  protected readonly dialog = inject(MatDialog);
  readonly options = model.required<ImagePreset[]>();
  readonly selectedUrl = model<string>("");
  protected readonly selectedDistinct = output<string>();

  readonly remove = output<string>();
  readonly add = output<string>();

  x = 1;

  private onAddSubmit(newUrl: string): void {
    this.add.emit(newUrl);
  }

  private onConfirmRemoval(url: string): void {
    this.remove.emit(url);
  }

  onAdd(): void {
    const ref = this.dialog.open<SingleInputDialog, SingleInputDialogData, string | null>(
      SingleInputDialog,
      {
        width: "560px",
        maxWidth: "94vw",
        panelClass: "pos-cyber-dialog",
        data: {
          title: "Add Category Image",
          subtitle: "Paste image's url in the input bellow.",
          label: "Category Image Url",
          placeholder: "e.g. https://picsum.photos/320?random=1",
          initialValue: `https://picsum.photos/320?random=${++this.x}`,
          prefixIcon: "image",
          hint: "SHOULD BE A VALID URL",
          confirmText: "Save Image",
          maxLength: 100,
          required: true,
        },
      },
    );
    ref.afterClosed().subscribe((result) => {
      if (result) {
        this.onAddSubmit(result);
      }
    });
  }

  onRemove(url: string): void {
    const ref = this.dialog.open<ConfirmationDialog, ConfirmDialogData, boolean>(
      ConfirmationDialog,
      {
        width: "440px",
        maxWidth: "94vw",
        panelClass: "pos-cyber-dialog",
        data: {
          title: "Confirm Removal",
          subtitle: "PRODUCT CATEGORY IMAGE",
          message:
            "Are you sure to remove this product category's image? This action can't be undone, proceed with caution.",
          confirmText: "Yes, absolutely!",
          cancelText: "Nah, Abort!",
          icon: "delete",
          tone: "danger",
          telemetryCode: "Admin/Owner required",
        },
      },
    );
    ref.afterClosed().subscribe((confirmed) => {
      if (confirmed) {
        this.onConfirmRemoval(url);
      }
    });
  }

  constructor() {
    this.selectedUrl.subscribe((v) => {
      this.selectedDistinct.emit(v);
    });
  }
}
