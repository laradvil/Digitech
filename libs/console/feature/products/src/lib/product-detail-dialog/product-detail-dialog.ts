import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import {
  form,
  FormField,
  min,
  minLength,
  required,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { PosCurrencyPipe } from '@lib/console-core';
import {
  ImagePresetsStore,
  ProductCategoriesStore,
  ProductStore,
} from '@lib/console-data-access';
import type {
  ImagePickerDialog,
  ImagePickerDialogData,
  ImagePickerDialogResult,
} from '@lib/console-feature-image-presets';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { AddProduct, Id, Product } from '@lib/shared-domain';
import { StringUtil, TimeUtil } from '@lib/shared-utils';
import { NgxMaskDirective } from 'ngx-mask';

export interface ProductDetailDialogData {
  product?: Product;
  dialogTitle?: string;
}

export interface ProductDetailDialogResult {
  updatedProduct?: Product;
  deletedId?: string;
}

type FormModel = Required<AddProduct>;

@Component({
  selector: 'pos-console-feature-product-detail',
  templateUrl: './product-detail-dialog.html',
  styleUrl: './product-detail-dialog.css',
  encapsulation: ViewEncapsulation.None,
  imports: [
    NgxMaskDirective,
    PosCurrencyPipe,
    DatePipe,
    FormField,
    NgTemplateOutlet,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatProgressSpinner,
    DialogShell,
  ],
})
export class ProductDetailDialog {
  private readonly dialogRef =
    inject<MatDialogRef<ProductDetailDialog, ProductDetailDialogResult>>(
      MatDialogRef,
    );
  readonly dialog = inject(MatDialog);
  readonly snackBar = inject(MatSnackBar);
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  readonly imageStore = inject(ImagePresetsStore);
  readonly data = inject<ProductDetailDialogData>(MAT_DIALOG_DATA);
  readonly formModel = signal<FormModel>(this.getInitialFormValue());
  readonly loaderState = signal<'loading' | 'submitting' | 'removing' | null>(
    null,
  );

  readonly form = form(this.formModel, (schema) => {
    required(schema.name, { message: "Product's name is required!" });
    required(schema.price, { message: "Product's price is required!" });
    required(schema.stock, { message: "Product's stock is required!" });
    min(schema.price, 1000, { message: 'Invalid price amount!' });
    min(schema.stock, 5, { message: 'Invalid stock amount!' });
    minLength(schema.categoryIds, 1, {
      message: 'Should have at least 1 category!',
    });
  });

  readonly now = TimeUtil.toUTCNoMs(new Date());
  readonly formV = this.form().value;

  readonly profit = computed(() => this.formV().price - this.formV().cost);
  readonly marginPercent = computed(() => {
    const price = this.formV().price;
    return price <= 0 ? 0 : Math.round((this.profit() / price) * 100);
  });

  close(result?: ProductDetailDialogResult): void {
    this.dialogRef.close(result);
  }

  async submitAdd() {
    if (this.form().invalid()) return;
    this.loaderState.set('submitting');
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 800));
      const product = await this.store.addItem(this.formV());
      this.notify('Successfully update product');
      this.close({ updatedProduct: product });
      this.loaderState.set(null);
    } catch (e) {
      this.notify(e);
      this.loaderState.set(null);
    }
  }

  async submitPatch(id: Id) {
    if (this.form().invalid()) return;
    this.loaderState.set('submitting');
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 800));
      const updated = await this.store.patchItem(id, this.formV());
      this.notify('Successfully update product');
      this.close({ updatedProduct: updated });
      this.loaderState.set(null);
    } catch (e) {
      this.notify(e);
      this.loaderState.set(null);
    }
  }

  async submitRemoval(id: Id) {
    try {
      this.loaderState.set('removing');
      await new Promise<void>((resolve) => setTimeout(resolve, 500));
      await this.store.removeItem(id);
      this.notify('Product removed successfully!');
      this.close({ deletedId: id });
    } catch (e) {
      this.notify(e);
    } finally {
      this.loaderState.set(null);
    }
  }

  async submit(e: Event) {
    e.preventDefault();
    const productId = this.data.product?.id;
    if (productId) {
      this.submitPatch(productId);
    } else {
      this.submitAdd();
    }
  }

  async removeItem(id: Id) {
    const data: ConfirmDialogData = {
      title: 'Confirm Removal',
      subtitle: 'Remove product',
      message:
        "Are you sure to remove this product ? This action can't be undone, proceed with caution.",
      confirmText: 'Yes, confirm',
      cancelText: 'Cancel',
      tone: 'danger',
    };
    const { ConfirmationDialog: Dialog } =
      await import('@lib/console-ui-confirmation-dialog');
    const ref = this.dialog.open<
      ConfirmationDialog,
      ConfirmDialogData,
      boolean
    >(Dialog, {
      width: '480px',
      maxWidth: '96vw',
      panelClass: 'pos-cyber-dialog',
      backdropClass: 'pos-dialog-backdrop-blur',
      data,
    });
    ref.afterClosed().subscribe(async (confirmed) => {
      if (!confirmed) return;
      await this.submitRemoval(id);
    });
  }

  protected async selectImage(): Promise<void> {
    const product = this.data.product;
    const selectedUrl = this.formV().imageUrl ?? product?.imageUrl ?? '';
    const { ImagePickerDialog: Dialog } =
      await import('@lib/console-feature-image-presets');
    this.dialog
      .open<ImagePickerDialog, ImagePickerDialogData, ImagePickerDialogResult>(
        Dialog,
        {
          width: '680px',
          maxWidth: '95vw',
          panelClass: 'pos-cyber-dialog',
          backdropClass: 'pos-dialog-backdrop-blur',
          data: {
            title: product?.name ?? 'New Product',
            selectedUrl,
          },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        const image = this.form.imageUrl;
        image().value.set(result.selectedUrl);
        image().markAsDirty();
      });
  }

  private getInitialFormValue(): FormModel {
    const product = this.data.product;
    const fallbackSKU = `P-${StringUtil.randomInRange(3).toUpperCase()}`
    return {
      name: product?.name ?? '',
      sku: product?.sku ?? fallbackSKU,
      station: product?.station ?? `STATION-${crypto.randomUUID()}`,
      tags: product?.tags ?? [],
      categoryIds: product?.categoryIds ?? [],
      cost: Math.max(0, product?.cost ?? 0),
      price: Math.max(0, product?.price ?? 0),
      stock: Math.max(0, Math.floor(product?.stock ?? 0)),
      isActive: product?.isActive ?? false,
      description: product?.description ?? '',
      imageUrl: product?.imageUrl ?? '',
    };
  }

  private notify(input: string | unknown): void {
    const message =
      typeof input === 'string'
        ? input
        : input instanceof Error
          ? input.message
          : 'Unknown error';
    const containerClass =
      input instanceof Error ? 'container-error' : 'container-primary';
    this.snackBar.open(message, 'OK', {
      duration: 5_000,
      panelClass: ['pos-snack-bar-panel', containerClass],
      horizontalPosition: 'center',
      verticalPosition: 'bottom',
    });
  }
}
