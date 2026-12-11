import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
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
import {
  LocalizationService,
  NotificationService,
  PosCurrencyPipe,
} from '@lib/console-core';
import {
  ImagePresetsStore,
  ProductCategoriesStore,
  ProductStore,
} from '@lib/console-data-access';
import type { Product, AddProduct, Id } from '@lib/console-domain';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import type {
  ImagePickerDialog,
  ImagePickerDialogData,
  ImagePickerDialogResult,
} from '@lib/console-ui-image-presets';
import { PosToneDirective } from '@lib/shared-ui-common';
import { StringUtil, TimeUtil } from '@lib/shared-utils';
import { NgxMaskDirective, provideNgxMask } from 'ngx-mask';

export interface ProductDetailDialogData {
  readonly product?: Product;
  readonly dialogTitle?: string;
}

export interface ProductDetailDialogResult {
  readonly updatedProduct?: Product;
  readonly deletedId?: string;
}

type FormModel = Required<AddProduct>;

@Component({
  selector: 'pos-console-feature-product-detail',
  templateUrl: './product-detail-dialog.html',
  styleUrl: './product-detail-dialog.css',
  providers: [
    provideNgxMask({
      prefix: 'Rp ',
      thousandSeparator: '.',
      decimalMarker: ',',
    }),
  ],
  imports: [
    NgxMaskDirective,
    PosCurrencyPipe,
    PosToneDirective,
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
  protected readonly i18n = inject(LocalizationService);
  private readonly notify = inject(NotificationService);
  readonly store = inject(ProductStore);
  readonly catStore = inject(ProductCategoriesStore);
  readonly imageStore = inject(ImagePresetsStore);
  readonly data = inject<ProductDetailDialogData>(MAT_DIALOG_DATA);
  readonly formModel = signal<FormModel>(this.getInitialFormValue());
  readonly loaderState = signal<'loading' | 'submitting' | 'removing' | null>(
    null,
  );

  readonly form = form(this.formModel, (schema) => {
    required(schema.name, {
      message: this.i18n.t('console.products.nameRequired'),
    });
    required(schema.price, {
      message: this.i18n.t('console.products.priceRequired'),
    });
    required(schema.stock, {
      message: this.i18n.t('console.products.stockRequired'),
    });
    min(schema.price, 1000, {
      message: this.i18n.t('console.products.invalidPrice'),
    });
    min(schema.stock, 5, {
      message: this.i18n.t('console.products.invalidStock'),
    });
    minLength(schema.categoryIds, 1, {
      message: this.i18n.t('console.products.categoryRequired'),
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
      const product = await this.store.addItem(this.formV());
      this.notify.success(this.i18n.t('console.products.created'));
      this.close({ updatedProduct: product });
      this.loaderState.set(null);
    } catch (e) {
      this.notify.error(e);
      this.loaderState.set(null);
    }
  }

  async submitPatch(id: Id) {
    if (this.form().invalid()) return;
    this.loaderState.set('submitting');
    try {
      const updated = await this.store.patchItem(id, this.formV());
      this.notify.success(this.i18n.t('console.products.updated'));
      this.close({ updatedProduct: updated });
      this.loaderState.set(null);
    } catch (e) {
      this.notify.error(e);
      this.loaderState.set(null);
    }
  }

  async submitRemoval(id: Id) {
    try {
      this.loaderState.set('removing');
      await this.store.removeItem(id);
      this.notify.success(this.i18n.t('console.products.removed'));
      this.close({ deletedId: id });
    } catch (e) {
      this.notify.error(e);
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
      title: this.i18n.t('console.products.deleteConfirmationTitle'),
      subtitle: this.i18n.t('console.products.deleteConfirmationSubtitle'),
      message: this.i18n.t('console.products.deleteConfirmationMessage'),
      confirmText: this.i18n.t('console.products.deleteConfirmation'),
      cancelText: this.i18n.t('console.products.deleteCancel'),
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
    const selectedImagePath =
      this.formV().imagePath || product?.imagePath || '';
    const selectedUrl =
      this.formV().imageUrl ||
      product?.imageUrl ||
      this.imageStore
        .items()
        .find((image) => image.imagePath === selectedImagePath)?.url ||
      selectedImagePath;
    const { ImagePickerDialog: Dialog } =
      await import('@lib/console-ui-image-presets');
    this.dialog
      .open<ImagePickerDialog, ImagePickerDialogData, ImagePickerDialogResult>(
        Dialog,
        {
          width: '820px',
          maxWidth: '95vw',
          panelClass: 'pos-cyber-dialog',
          backdropClass: 'pos-dialog-backdrop-blur',
          data: {
            title: product?.name ?? this.i18n.t('console.products.addNew'),
            selectedImagePath,
            selectedUrl,
            images: this.imageStore.items(),
          },
        },
      )
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        if (
          this.formV().imageUrl === result.selectedUrl &&
          this.formV().imagePath === result.selectedImagePath
        ) {
          return;
        }
        const image = this.form.imageUrl;
        image().value.set(result.selectedUrl);
        image().markAsDirty();
        const imagePath = this.form.imagePath;
        imagePath().value.set(result.selectedImagePath);
        imagePath().markAsDirty();
      });
  }

  private getInitialFormValue(): FormModel {
    const product = this.data.product;
    const fallbackSKU = `P-${StringUtil.randomInRange(3).toUpperCase()}`;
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
      imagePath: product?.imagePath ?? product?.imageUrl ?? '',
      imageUrl: product?.imageUrl ?? '',
    };
  }
}
