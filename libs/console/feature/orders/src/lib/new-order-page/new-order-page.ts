import {
  Component,
  computed,
  DestroyRef,
  effect,
  HostListener,
  inject,
  resource,
  signal,
  ViewContainerRef,
} from '@angular/core';
import {
  disabled,
  form,
  FormField,
  maxLength,
  min,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatRippleModule } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatDivider } from '@angular/material/divider';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import {
  BreakpointService,
  LocalizationService,
  NotificationService,
  PosCurrencyPipe,
} from '@console/core';
import {
  AuthRepo,
  OrderStore,
  ProductCategoryRepo,
  ProductRepo,
  RepoError,
} from '@console/data-access';
import {
  CONSOLE_BASE_URL,
  type CreateOrder,
  type Order,
  type Product,
  type ProductCategory,
} from '@console/domain';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@console/ui-confirmation-dialog';
import {
  PageHeader,
  PosCascadeItemDirective,
  PosCyberSurfaceDirective,
  PosInteractiveCardDirective,
  PosToneDirective,
  ShellLoaderService,
} from '@shared/ui-common';
import { firstValueFrom } from 'rxjs';

import {
  buildCreateOrderInput,
  calculateNewOrderTotals,
  clearNewOrderDraft,
  readNewOrderDraft,
  writeNewOrderDraft,
  type NewOrderCartLine,
  type NewOrderDraftLine,
} from '../new-order.helpers';

interface NewOrderFormModel {
  customerName: string;
  discountAmount: number;
}

@Component({
  selector: 'pos-console-feature-new-order-page',
  templateUrl: './new-order-page.html',
  styleUrl: './new-order-page.css',
  imports: [
    FormField,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatDivider,
    MatExpansionModule,
    MatFormFieldModule,
    MatIcon,
    MatInputModule,
    MatProgressSpinner,
    MatRippleModule,
    PageHeader,
    PosCascadeItemDirective,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    PosInteractiveCardDirective,
    PosToneDirective,
  ],
})
export class NewOrderPage {
  private readonly dialog = inject(MatDialog);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthRepo);
  private readonly orderStore = inject(OrderStore);
  private readonly productRepo = inject(ProductRepo);
  private readonly productCategoryRepo = inject(ProductCategoryRepo);
  private readonly notify = inject(NotificationService);
  private readonly shellLoader = inject(ShellLoaderService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly i18n = inject(LocalizationService);
  protected readonly bp = inject(BreakpointService);
  protected readonly cartExpanded = signal(!this.bp.isMobile());

  protected readonly formModel = signal<NewOrderFormModel>({
    customerName: '',
    discountAmount: 0,
  });
  protected readonly savedOrder = signal<Order | undefined>(undefined);
  protected readonly form = form(this.formModel, (schema) => {
    maxLength(schema.customerName, 120);
    min(schema.discountAmount, 0, {
      message: this.i18n.t('console.orders.invalidDiscount'),
    });
    disabled(schema.customerName, { when: () => !!this.savedOrder() });
    disabled(schema.discountAmount, { when: () => !!this.savedOrder() });
  });

  protected readonly productSearch = signal('');
  protected readonly selectedCategoryIds = signal<string[]>([]);
  protected readonly cart = signal<NewOrderCartLine[]>([]);
  protected readonly cartInputError = signal('');
  protected readonly submitError = signal('');
  protected readonly submitting = signal(false);
  protected readonly confirmationPending = signal(false);
  private readonly draftRestored = signal(false);
  private readonly pendingDraftLines = signal<
    readonly NewOrderDraftLine[] | null
  >(null);
  private readonly draftOwnerId = signal<string | null>(null);

  protected readonly products = resource<Product[], string>({
    params: () => this.productSearch().trim(),
    loader: ({ params, abortSignal }) =>
      this.productRepo.listOrderableProducts(params, {
        signal: abortSignal,
      }),
    defaultValue: [],
  });

  protected readonly categories = resource<ProductCategory[], string>({
    params: () => '',
    loader: ({ abortSignal }) =>
      this.productCategoryRepo.listOrderable({ signal: abortSignal }),
    defaultValue: [],
  });

  protected readonly categoryById = computed(
    () =>
      new Map(
        this.categories.value().map((category) => [category.id, category]),
      ),
  );
  protected readonly visibleProducts = computed(() => {
    const categoryIds = this.selectedCategoryIds();
    return this.products
      .value()
      .filter(
        (product) =>
          categoryIds.length === 0 ||
          product.categoryIds.some((categoryId) =>
            categoryIds.includes(categoryId),
          ),
      );
  });

  protected readonly totals = computed(() =>
    calculateNewOrderTotals(this.cart(), this.formModel().discountAmount),
  );
  protected readonly cartItemCount = computed(() =>
    this.cart().reduce((sum, line) => sum + line.quantity, 0),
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
  protected readonly canSave = computed(
    () =>
      this.cart().length > 0 &&
      !this.discountError() &&
      !this.form.customerName().invalid() &&
      Number.isSafeInteger(this.totals().total) &&
      !this.submitting() &&
      !this.confirmationPending() &&
      !this.savedOrder(),
  );

  constructor() {
    this.restorePersistedDraft();
    effect(() => {
      const pending = this.pendingDraftLines();
      if (!pending || this.products.isLoading()) return;
      const productById = new Map(
        this.products.value().map((product) => [product.id, product]),
      );
      this.cart.set(
        pending.flatMap((line) => {
          const product = productById.get(line.productId);
          const quantity = product ? Math.min(line.quantity, product.stock) : 0;
          return product && quantity >= 1
            ? [{ product, quantity, note: line.note }]
            : [];
        }),
      );
      this.pendingDraftLines.set(null);
      this.draftRestored.set(true);
    });
    effect(() => {
      this.persistDraftOnChange();
    });
    effect(() => {
      if (this.orderStore.isLoading()) {
        this.shellLoader.openTopLine(
          this.i18n.t('console.orders.refreshing'),
          this.i18n.t('console.orders.loading'),
        );
      } else {
        this.shellLoader.closeTopLine();
      }
    });
    this.destroyRef.onDestroy(() => this.shellLoader.closeTopLine());
  }

  @HostListener('window:beforeunload', ['$event'])
  protectDraftOnReload(event: BeforeUnloadEvent): void {
    if (this.hasDraftContent() && !this.savedOrder()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  protected setProductSearch(event: Event): void {
    this.productSearch.set(this.eventValue(event));
  }

  protected selectCategory(categoryId: string, selected: boolean): void {
    if (!categoryId) {
      if (selected) this.selectedCategoryIds.set([]);
      return;
    }

    this.selectedCategoryIds.update((categoryIds) => {
      if (selected) {
        return categoryIds.includes(categoryId)
          ? categoryIds
          : [...categoryIds, categoryId];
      }
      return categoryIds.filter((id) => id !== categoryId);
    });
  }

  protected categoryName(product: Product): string {
    const categoryId = product.categoryIds[0];
    return categoryId ? (this.categoryById().get(categoryId)?.name ?? '') : '';
  }

  protected categoryIcon(product: Product): string {
    const categoryId = product.categoryIds[0];
    return categoryId
      ? (this.categoryById().get(categoryId)?.icon ?? 'restaurant')
      : 'restaurant';
  }

  protected canAddProduct(product: Product): boolean {
    const quantityInCart =
      this.cart().find((line) => line.product.id === product.id)?.quantity ?? 0;
    return product.stock > quantityInCart && !this.savedOrder();
  }

  protected addProduct(product: Product): void {
    if (this.savedOrder()) return;

    const existing = this.cart().find((line) => line.product.id === product.id);
    if (existing && existing.quantity >= product.stock) {
      this.cartInputError.set(
        this.i18n.t('console.orders.stockLimit', { name: product.name }),
      );
      return;
    }
    if (!existing && product.stock < 1) {
      this.cartInputError.set(
        this.i18n.t('console.orders.stockLimit', { name: product.name }),
      );
      return;
    }

    this.cart.update((lines) => {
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
    const line = this.cart().find((item) => item.product.id === productId);
    if (!input || !line) return;

    if (!this.updateQuantity(productId, Number(input.value))) {
      input.value = String(line.quantity);
    }
  }

  protected adjustQuantity(productId: string, change: -1 | 1): void {
    const line = this.cart().find((item) => item.product.id === productId);
    if (!line || this.savedOrder()) return;

    const quantity = line.quantity + change;
    if (quantity < 1 || quantity > line.product.stock) return;
    this.updateQuantity(productId, quantity);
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
    if (this.savedOrder()) {
      await this.returnToPendingOrders();
      return;
    }
    if (!this.canSave()) return;

    this.cartInputError.set('');
    const result = buildCreateOrderInput(
      this.cart(),
      this.formModel().customerName,
      this.formModel().discountAmount,
    );
    if (!result.success) {
      this.submitError.set(this.i18n.t('console.orders.invalidDraft'));
      return;
    }

    this.confirmationPending.set(true);
    this.submitError.set('');
    let confirmed: boolean;
    try {
      const { ConfirmationDialog } =
        await import('@console/ui-confirmation-dialog');
      const confirmationRef = this.dialog.open<
        ConfirmationDialog,
        ConfirmDialogData,
        boolean
      >(ConfirmationDialog, {
        width: '480px',
        maxWidth: '96vw',
        panelClass: 'pos-cyber-dialog',
        backdropClass: 'pos-dialog-backdrop-blur',
        data: this.savePendingConfirmationData(result.data),
        viewContainerRef: this.viewContainerRef,
      });
      confirmed =
        (await firstValueFrom(confirmationRef.afterClosed())) === true;
    } catch {
      this.submitError.set(
        this.i18n.t('console.orders.saveConfirmationFailed'),
      );
      this.confirmationPending.set(false);
      return;
    }
    this.confirmationPending.set(false);
    if (!confirmed) return;

    this.submitting.set(true);
    this.submitError.set('');
    let order: Order;
    try {
      order = await this.orderStore.addItem(result.data);
    } catch (error) {
      this.submitError.set(this.errorMessage(error));
      this.submitting.set(false);
      return;
    }

    this.savedOrder.set(order);
    clearNewOrderDraft();
    this.submitting.set(false);
    this.notify.success(this.i18n.t('console.orders.pendingSaved'));
    await this.returnToPendingOrders();
  }

  protected async returnToOrders(): Promise<void> {
    if (this.savedOrder()) {
      await this.returnToPendingOrders();
      return;
    }
    try {
      await this.router.navigate([`${CONSOLE_BASE_URL}/orders`]);
    } catch {
      this.submitError.set(
        this.i18n.t('console.orders.ordersNavigationFailed'),
      );
    }
  }

  private restorePersistedDraft(): void {
    const draft = readNewOrderDraft();
    const ownerId = this.auth.currentUser()?.id ?? null;
    const workspaceId = this.auth.activeWorkspaceId() ?? null;
    const owned =
      draft !== null &&
      ownerId !== null &&
      draft.userId === ownerId &&
      draft.workspaceId === workspaceId;
    if (!owned) {
      if (draft !== null) clearNewOrderDraft();
      this.draftOwnerId.set(ownerId);
      this.draftRestored.set(true);
      return;
    }
    this.draftOwnerId.set(ownerId);
    this.formModel.set({
      customerName: draft.customerName,
      discountAmount: draft.discountAmount,
    });
    this.pendingDraftLines.set(draft.lines);
    this.draftRestored.set(draft.lines.length === 0);
  }

  private persistDraftOnChange(): void {
    const cart = this.cart();
    const formModel = this.formModel();
    if (!this.draftRestored() || this.pendingDraftLines() !== null) return;

    if (this.savedOrder()) {
      clearNewOrderDraft();
      return;
    }

    const ownerId = this.auth.currentUser()?.id ?? null;
    if (!ownerId) return;
    const previousOwnerId = this.draftOwnerId();
    if (previousOwnerId !== null && previousOwnerId !== ownerId) {
      // A different user now owns this page session: drop the old draft.
      this.cart.set([]);
      this.formModel.set({ customerName: '', discountAmount: 0 });
      this.draftOwnerId.set(ownerId);
      clearNewOrderDraft();
      return;
    }
    if (previousOwnerId !== ownerId) this.draftOwnerId.set(ownerId);

    const hasContent =
      cart.length > 0 ||
      formModel.customerName.trim().length > 0 ||
      formModel.discountAmount !== 0;
    if (!hasContent) {
      clearNewOrderDraft();
      return;
    }

    writeNewOrderDraft({
      userId: ownerId,
      workspaceId: this.auth.activeWorkspaceId() ?? null,
      customerName: formModel.customerName,
      discountAmount: formModel.discountAmount,
      lines: cart.map((line) => ({
        productId: line.product.id,
        quantity: line.quantity,
        note: line.note,
      })),
      updatedAt: new Date().toISOString(),
    });
  }

  async canDeactivate(): Promise<boolean> {
    // Locking the screen is not discarding: the persisted draft is
    // restored for the same user after unlock.
    if (this.auth.requiresReauthentication()) return true;
    if (this.savedOrder()) return true;
    if (this.submitting() || this.confirmationPending()) return false;
    if (!this.hasDraftContent()) return true;

    this.confirmationPending.set(true);
    try {
      const { ConfirmationDialog } =
        await import('@console/ui-confirmation-dialog');
      const ref = this.dialog.open<
        ConfirmationDialog,
        ConfirmDialogData,
        boolean
      >(ConfirmationDialog, {
        width: '480px',
        maxWidth: '96vw',
        panelClass: 'pos-cyber-dialog',
        backdropClass: 'pos-dialog-backdrop-blur',
        data: this.discardConfirmationData(),
        viewContainerRef: this.viewContainerRef,
      });
      return (await firstValueFrom(ref.afterClosed())) === true;
    } catch {
      this.submitError.set(
        this.i18n.t('console.orders.discardConfirmationFailed'),
      );
      return false;
    } finally {
      this.confirmationPending.set(false);
    }
  }

  private async returnToPendingOrders(): Promise<void> {
    try {
      const navigated = await this.router.navigate([
        `${CONSOLE_BASE_URL}/orders`,
      ]);
      if (!navigated) {
        this.submitError.set(
          this.i18n.t('console.orders.pendingNavigationFailed'),
        );
      }
    } catch {
      this.submitError.set(
        this.i18n.t('console.orders.pendingNavigationFailed'),
      );
    }
  }

  private discardConfirmationData(): ConfirmDialogData {
    return {
      title: this.i18n.t('console.orders.discardDraftTitle'),
      subtitle: this.i18n.t('console.orders.discardDraftSubtitle'),
      message: this.i18n.t('console.orders.discardDraftMessage'),
      confirmText: this.i18n.t('console.orders.discardDraft'),
      cancelText: this.i18n.t('console.orders.keepDraft'),
      icon: 'warning',
      tone: 'danger',
    };
  }

  private savePendingConfirmationData(draft: CreateOrder): ConfirmDialogData {
    const totals = this.totals();
    const itemCount = draft.items.reduce(
      (count, item) => count + item.quantity,
      0,
    );
    return {
      title: this.i18n.t('console.orders.savePendingConfirmationTitle'),
      subtitle: this.i18n.t('console.orders.savePendingConfirmationSubtitle'),
      message: this.i18n.t('console.orders.savePendingConfirmationMessage'),
      confirmText: this.i18n.t('console.orders.saveAsPending'),
      cancelText: this.i18n.t('console.orders.keepDraft'),
      icon: 'save',
      tone: 'info',
      review: {
        heading: this.i18n.t('console.orders.cartItems'),
        itemCount: this.i18n.tPlural(
          'console.orders.cartItemCount',
          itemCount,
          { count: this.i18n.formatNumber(itemCount) ?? itemCount },
        ),
        items: draft.items.map((item) => ({
          title: item.name,
          detail: this.i18n.t('console.orders.confirmationItemDetail', {
            quantity: this.i18n.formatNumber(item.quantity) ?? item.quantity,
            unitPrice:
              this.i18n.formatCurrency(item.unitPrice) ?? item.unitPrice,
          }),
          note: item.note
            ? this.i18n.t('console.orders.confirmationItemNote', {
                note: item.note,
              })
            : undefined,
          amount:
            this.i18n.formatCurrency(item.subtotal) ?? String(item.subtotal),
        })),
        summary: [
          {
            label: this.i18n.t('console.orders.customerName'),
            value: draft.customerName || this.i18n.t('console.orders.guest'),
          },
          {
            label: this.i18n.t('console.orders.subtotal'),
            value:
              this.i18n.formatCurrency(totals.subtotal) ??
              String(totals.subtotal),
          },
          {
            label: this.i18n.t('console.orders.discount'),
            value:
              this.i18n.formatCurrency(totals.discount) ??
              String(totals.discount),
          },
          ...(totals.tax !== 0
            ? [
                {
                  label: this.i18n.t('console.orders.tax'),
                  value:
                    this.i18n.formatCurrency(totals.tax) ?? String(totals.tax),
                },
              ]
            : []),
          {
            label: this.i18n.t('console.orders.total'),
            value:
              this.i18n.formatCurrency(totals.total) ?? String(totals.total),
            emphasize: true,
          },
        ],
      },
    };
  }

  private eventValue(event: Event): string {
    return this.inputElement(event)?.value ?? '';
  }

  private inputElement(event: Event): HTMLInputElement | null {
    const target = event.target;
    return target instanceof HTMLInputElement ? target : null;
  }

  private updateQuantity(productId: string, quantity: number): boolean {
    if (this.savedOrder()) return false;

    const line = this.cart().find((item) => item.product.id === productId);
    if (!line) return false;

    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > line.product.stock
    ) {
      this.cartInputError.set(
        quantity > line.product.stock
          ? this.i18n.t('console.orders.stockLimit', {
              name: line.product.name,
            })
          : this.i18n.t('console.orders.invalidQuantity'),
      );
      return false;
    }

    const nextLines = this.cart().map((item) =>
      item.product.id === productId ? { ...item, quantity } : item,
    );
    const nextTotals = calculateNewOrderTotals(
      nextLines,
      this.formModel().discountAmount,
    );
    if (!Number.isSafeInteger(nextTotals.total)) {
      this.cartInputError.set(this.i18n.t('console.orders.invalidQuantity'));
      return false;
    }

    this.cart.set(nextLines);
    this.cartInputError.set('');
    this.submitError.set('');
    return true;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof RepoError) {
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
