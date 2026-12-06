import {
  Component,
  computed,
  inject,
  resource,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { form, FormField, maxLength, min } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { LocalizationService, PosCurrencyPipe } from '@lib/console-core';
import { OrderStore, ProductRepo } from '@lib/console-data-access';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import { RepositoryError } from '@lib/shared-data-access';
import type { Order, Product } from '@lib/shared-domain';
import { PosCyberSurfaceDirective } from '@lib/shared-ui';
import { firstValueFrom } from 'rxjs';

import {
  buildCreateOrderInput,
  calculateNewOrderTotals,
  type NewOrderCartLine,
} from '../new-order.helpers';

export interface NewOrderDialogResult {
  readonly order: Order;
  readonly checkout: boolean;
}

interface NewOrderFormModel {
  customerName: string;
  discountAmount: number;
}

@Component({
  selector: 'pos-console-feature-new-order-dialog',
  templateUrl: './new-order-dialog.html',
  styleUrl: './new-order-dialog.css',
  imports: [
    DialogShell,
    FormField,
    MatButtonModule,
    MatIcon,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
  ],
})
export class NewOrderDialog {
  private readonly dialogRef =
    inject<MatDialogRef<NewOrderDialog, NewOrderDialogResult | null>>(
      MatDialogRef,
    );
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly productRepo = inject(ProductRepo);
  private readonly store = inject(OrderStore);
  protected readonly i18n = inject(LocalizationService);

  protected readonly formModel = signal<NewOrderFormModel>({
    customerName: '',
    discountAmount: 0,
  });
  protected readonly form = form(this.formModel, (schema) => {
    maxLength(schema.customerName, 120);
    min(schema.discountAmount, 0, {
      message: this.i18n.t('console.orders.invalidDiscount'),
    });
  });
  protected readonly productSearch = signal('');
  protected readonly cart = signal<NewOrderCartLine[]>([]);
  protected readonly cartInputError = signal('');
  protected readonly submitError = signal('');
  protected readonly submitting = signal(false);
  protected readonly confirmationPending = signal(false);

  protected readonly products = resource<Product[], string>({
    params: () => this.productSearch().trim(),
    loader: ({ params, abortSignal }) =>
      this.productRepo.listOrderableProducts(params, {
        signal: abortSignal,
      }),
    defaultValue: [],
  });

  protected readonly totals = computed(() =>
    calculateNewOrderTotals(this.cart(), this.formModel().discountAmount),
  );
  protected readonly discountError = computed(() => {
    const amount = this.formModel().discountAmount;
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      this.form.discountAmount().invalid()
    ) {
      return this.i18n.t('console.orders.invalidDiscount');
    }
    if (amount > this.totals().subtotal) {
      return this.i18n.t('console.orders.discountExceedsSubtotal');
    }
    return '';
  });
  protected readonly hasDraftContent = computed(
    () =>
      this.cart().length > 0 ||
      this.formModel().customerName.trim().length > 0 ||
      this.formModel().discountAmount !== 0,
  );

  protected readonly canSubmit = computed(
    () =>
      this.cart().length > 0 &&
      !this.cartInputError() &&
      !this.discountError() &&
      Number.isSafeInteger(this.totals().total) &&
      !this.submitting() &&
      !this.confirmationPending(),
  );

  protected setProductSearch(event: Event): void {
    this.productSearch.set(this.eventValue(event));
  }

  protected addProduct(product: Product): void {
    const existing = this.cart().find((line) => line.product.id === product.id);
    if (existing && !Number.isSafeInteger(existing.quantity + 1)) {
      this.cartInputError.set(this.i18n.t('console.orders.invalidQuantity'));
      return;
    }

    this.cart.update((lines) => {
      const existing = lines.find((line) => line.product.id === product.id);
      if (existing) {
        return lines.map((line) =>
          line.product.id === product.id
            ? { ...line, quantity: line.quantity + 1 }
            : line,
        );
      }
      return [...lines, { product, quantity: 1, note: '' }];
    });
    this.cartInputError.set('');
    this.submitError.set('');
  }

  protected setQuantity(productId: string, event: Event): void {
    const input = this.inputElement(event);
    if (!input) return;

    const quantity = Number(input.value);
    const productLine = this.cart().find(
      (line) => line.product.id === productId,
    );
    if (!productLine) return;
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      this.cartInputError.set(this.i18n.t('console.orders.invalidQuantity'));
      input.value = String(productLine.quantity);
      return;
    }

    const nextLines = this.cart().map((line) =>
      line.product.id === productId ? { ...line, quantity } : line,
    );
    const nextTotals = calculateNewOrderTotals(
      nextLines,
      this.formModel().discountAmount,
    );
    if (!Number.isSafeInteger(nextTotals.total)) {
      this.cartInputError.set(this.i18n.t('console.orders.invalidQuantity'));
      input.value = String(productLine.quantity);
      return;
    }

    this.cart.set(nextLines);
    this.cartInputError.set('');
    this.submitError.set('');
  }

  protected setItemNote(productId: string, event: Event): void {
    const note = this.eventValue(event);
    this.cart.update((lines) =>
      lines.map((line) =>
        line.product.id === productId ? { ...line, note } : line,
      ),
    );
  }

  protected removeProduct(productId: string): void {
    this.cart.update((lines) =>
      lines.filter((line) => line.product.id !== productId),
    );
    this.cartInputError.set('');
    this.submitError.set('');
  }

  protected async saveAsPending(): Promise<void> {
    await this.submitOrder(false);
  }

  protected async continueToPayment(): Promise<void> {
    await this.submitOrder(true);
  }

  protected async requestClose(): Promise<void> {
    if (this.submitting() || this.confirmationPending()) return;
    if (!this.hasDraftContent()) {
      this.dialogRef.close();
      return;
    }

    this.confirmationPending.set(true);
    try {
      const { ConfirmationDialog } =
        await import('@lib/console-ui-confirmation-dialog');
      const ref = this.dialog.open<
        ConfirmationDialog,
        ConfirmDialogData,
        boolean
      >(ConfirmationDialog, {
        width: '480px',
        maxWidth: '96vw',
        panelClass: 'pos-cyber-dialog',
        backdropClass: 'pos-dialog-backdrop-blur',
        data: {
          title: this.i18n.t('console.orders.discardDraftTitle'),
          subtitle: this.i18n.t('console.orders.discardDraftSubtitle'),
          message: this.i18n.t('console.orders.discardDraftMessage'),
          confirmText: this.i18n.t('console.orders.discardDraft'),
          cancelText: this.i18n.t('console.orders.keepDraft'),
          icon: 'warning',
          tone: 'danger',
        },
        viewContainerRef: this.viewContainerRef,
      });
      if ((await firstValueFrom(ref.afterClosed())) === true) {
        this.dialogRef.close();
      }
    } catch {
      this.submitError.set(
        this.i18n.t('console.orders.discardConfirmationFailed'),
      );
    } finally {
      this.confirmationPending.set(false);
    }
  }

  private async submitOrder(checkout: boolean): Promise<void> {
    if (!this.canSubmit()) return;

    const result = buildCreateOrderInput(
      this.cart(),
      this.formModel().customerName,
      this.formModel().discountAmount,
    );
    if (!result.success) {
      this.submitError.set(this.i18n.t('console.orders.invalidDraft'));
      return;
    }

    this.submitting.set(true);
    this.submitError.set('');
    try {
      const order = await this.store.addItem(result.data);
      this.dialogRef.close({ order, checkout });
    } catch (error) {
      this.submitError.set(this.errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  private eventValue(event: Event): string {
    return this.inputElement(event)?.value ?? '';
  }

  private inputElement(event: Event): HTMLInputElement | null {
    return event.target instanceof HTMLInputElement ? event.target : null;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof RepositoryError) {
      if (error.code === 'CONFLICT') {
        this.products.reload();
        return this.i18n.t('console.orders.staleProduct');
      }
      if (error.code === 'NOT_FOUND') {
        this.products.reload();
        return this.i18n.t('console.orders.unavailableProduct');
      }
    }
    return this.i18n.t('console.orders.saveFailed');
  }
}
