import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
  ViewContainerRef,
} from '@angular/core';
import { form, FormField, min } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import {
  LocalizationService,
  NotificationService,
  PosCurrencyPipe,
} from '@lib/console-core';
import { AuthRepo, OrderStore } from '@lib/console-data-access';
import type {
  ConfirmationDialog,
  ConfirmDialogData,
} from '@lib/console-ui-confirmation-dialog';
import { DialogShell } from '@lib/console-ui-dialog-shell';
import type {
  Order,
  PaymentCompletion,
  PaymentMethod,
  PaymentRequest,
  QrisPayloadSummary,
} from '@lib/shared-domain';
import { parseQrisPayload } from '@lib/shared-domain';
import { PosCyberSurfaceDirective, PosToneDirective } from '@lib/shared-ui';
import { NgxMaskDirective, provideNgxMask } from 'ngx-mask';
import { firstValueFrom } from 'rxjs';

import { decodeQrisImage } from '../qris-image-decoder';

interface PaymentFormModel {
  method: PaymentMethod;
  amountTendered: number;
  staticQrAttested: boolean;
  offlinePaymentVerified: boolean;
}

type QrisScanState = 'idle' | 'decoding' | 'valid' | 'invalid';

@Component({
  selector: 'pos-console-feature-order-payment-dialog',
  templateUrl: './order-payment-dialog.html',
  providers: [
    provideNgxMask({
      prefix: 'Rp ',
      thousandSeparator: '.',
      decimalMarker: ',',
    }),
  ],
  imports: [
    DialogShell,
    FormField,
    MatButtonModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinner,
    MatSelectModule,
    NgxMaskDirective,
    PosCurrencyPipe,
    PosCyberSurfaceDirective,
    PosToneDirective,
  ],
})
export class OrderPaymentDialog implements OnDestroy {
  private readonly data = inject<Order>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<OrderPaymentDialog>>(MatDialogRef);
  private readonly dialog = inject(MatDialog);
  private readonly document = inject(DOCUMENT);
  private readonly viewContainerRef = inject(ViewContainerRef);
  protected readonly auth = inject(AuthRepo);
  private readonly store = inject(OrderStore);
  private readonly notify = inject(NotificationService);
  protected readonly i18n = inject(LocalizationService);

  protected readonly order = this.data;
  protected readonly formModel = signal<PaymentFormModel>({
    method: 'CASH',
    amountTendered: this.order.total,
    staticQrAttested: false,
    offlinePaymentVerified: false,
  });
  protected readonly form = form(this.formModel, (schema) => {
    min(schema.amountTendered, this.order.total, {
      message: this.i18n.t('console.payment.cashMustCover'),
      when: ({ valueOf }) => valueOf(schema.method) === 'CASH',
    });
  });
  protected readonly scanState = signal<QrisScanState>('idle');
  protected readonly scanError = signal('');
  protected readonly scannedPayload = signal<QrisPayloadSummary | undefined>(
    undefined,
  );
  protected readonly previewUrl = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly completion = signal<PaymentCompletion | undefined>(
    undefined,
  );

  protected readonly qrisAmountMatches = computed(() => {
    const scan = this.scannedPayload();
    return scan?.amount === undefined || scan.amount === this.order.total;
  });
  protected readonly cashChange = computed(() =>
    Math.max(0, this.formModel().amountTendered - this.order.total),
  );
  protected readonly cashTenderIsWhole = computed(() =>
    Number.isSafeInteger(this.formModel().amountTendered),
  );

  protected readonly canSubmit = computed(() => {
    if (
      this.submitting() ||
      this.confirmationPending() ||
      this.form().invalid()
    ) {
      return false;
    }

    const model = this.formModel();
    if (model.method === 'CASH') {
      return (
        this.cashTenderIsWhole() && model.amountTendered >= this.order.total
      );
    }
    if (model.method === 'CARD' || model.method === 'E_WALLET') {
      return model.offlinePaymentVerified;
    }

    const scan = this.scannedPayload();
    if (!scan || !this.qrisAmountMatches()) return false;
    return scan.amount !== undefined || model.staticQrAttested;
  });

  private readonly requestId = crypto.randomUUID();
  protected readonly confirmationPending = signal(false);

  protected resetPaymentAttestations(): void {
    this.form.staticQrAttested().value.set(false);
    this.form.offlinePaymentVerified().value.set(false);
  }

  protected async selectQrImage(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.scanState() === 'decoding' || this.submitting()) return;

    this.clearPreview();
    this.scanError.set('');
    this.scannedPayload.set(undefined);
    this.scanState.set('decoding');
    this.form.staticQrAttested().value.set(false);
    this.previewUrl.set(URL.createObjectURL(file));

    try {
      const payload = await decodeQrisImage(file, (key) =>
        this.i18n.t(`console.payment.${key}`),
      );
      const parsed = parseQrisPayload(payload);
      if (!parsed.success) {
        throw new Error(this.i18n.t('console.payment.invalidQrisData'));
      }
      this.scannedPayload.set(parsed.data);
      this.scanState.set('valid');
    } catch (error) {
      this.scanError.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('console.payment.unableToScan'),
      );
      this.scanState.set('invalid');
    }
  }

  protected clearQrImage(): void {
    this.clearPreview();
    this.scannedPayload.set(undefined);
    this.scanError.set('');
    this.scanState.set('idle');
    this.form.staticQrAttested().value.set(false);
  }

  protected async confirmPayment(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit() || this.confirmationPending()) return;

    this.confirmationPending.set(true);
    try {
      const confirmed = await this.openConfirmation(
        this.paymentConfirmationData(),
      );
      if (confirmed) await this.recordPayment();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.confirmationPending.set(false);
    }
  }

  protected async requestCancel(): Promise<void> {
    if (this.completion()) {
      this.close();
      return;
    }
    if (this.submitting() || this.confirmationPending()) return;

    this.confirmationPending.set(true);
    try {
      const canceled = await this.openConfirmation({
        title: this.i18n.t('console.payment.cancelConfirmationTitle'),
        subtitle: this.i18n.t('console.payment.cancelConfirmationSubtitle'),
        message: this.i18n.t('console.payment.cancelConfirmationMessage'),
        confirmText: this.i18n.t('console.payment.discard'),
        cancelText: this.i18n.t('console.payment.keep'),
        icon: 'warning',
        tone: 'danger',
      });
      if (canceled) this.close();
    } catch (error) {
      this.notify.error(error);
    } finally {
      this.confirmationPending.set(false);
    }
  }

  private async recordPayment(): Promise<void> {
    const model = this.formModel();

    const requestBase = {
      orderId: this.order.id,
      requestId: this.requestId,
      amountTendered:
        model.method === 'CASH' ? model.amountTendered : this.order.total,
    };

    let request: PaymentRequest;
    if (model.method === 'QRIS') {
      const scan = this.scannedPayload();
      if (!scan) return;
      request = {
        ...requestBase,
        method: 'QRIS',
        qrPayload: scan.rawPayload,
        staticQrAttested: scan.amount === undefined && model.staticQrAttested,
      };
    } else {
      request = { ...requestBase, method: model.method };
    }

    this.submitting.set(true);
    this.submitError.set('');
    try {
      this.completion.set(await this.store.completePayment(request));
      this.notify.success(this.i18n.t('console.payment.recordedSuccess'));
    } catch (error) {
      this.notify.error(error);
      this.submitError.set(
        error instanceof Error
          ? error.message
          : this.i18n.t('console.payment.unableToRecord'),
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected printReceipt(): void {
    const result = this.completion();
    if (!result) return;
    const printWindow = this.document.defaultView?.open(
      '',
      '_blank',
      'popup,width=420,height=720',
    );
    if (!printWindow) {
      this.notify.error(new Error(this.i18n.t('console.payment.allowPopups')));
      return;
    }

    const printDocument = printWindow.document;
    const receipt = result.receipt;
    printDocument.title = `Receipt ${receipt.receiptNumber}`;

    const style = printDocument.createElement('style');
    style.textContent = `
      @page { size: 80mm auto; margin: 4mm; }
      * { box-sizing: border-box; }
      body {
        color: #111;
        font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;
        margin: 0 auto;
        max-width: 72mm;
      }
      h1, .center { text-align: center; }
      h1 { font: 700 18px/1.2 sans-serif; margin: 0 0 8px; }
      p { margin: 3px 0; }
      hr { border: 0; border-top: 1px dashed #555; margin: 10px 0; }
      .row, .item { display: flex; justify-content: space-between; gap: 8px; }
      .item { margin: 6px 0; }
      .item-name { max-width: 48mm; overflow-wrap: anywhere; }
      .total { font-weight: 700; font-size: 14px; }
      .footer { margin-top: 16px; }
    `;
    printDocument.head.append(style);

    const content = printDocument.createElement('main');
    const heading = printDocument.createElement('h1');
    heading.textContent = receipt.storeName;
    content.append(heading);
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.receipt'),
      receipt.receiptNumber,
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.issued'),
      this.i18n.formatDate(receipt.issuedAt, 'medium'),
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.cashier'),
      receipt.cashierName,
    );
    if (receipt.customerName) {
      this.appendPrintLine(
        printDocument,
        content,
        this.i18n.t('console.payment.customer'),
        receipt.customerName,
      );
    }

    const divider = printDocument.createElement('hr');
    content.append(divider);
    for (const line of receipt.lines) {
      const item = printDocument.createElement('div');
      item.className = 'item';
      const itemName = printDocument.createElement('span');
      itemName.className = 'item-name';
      itemName.textContent = `${line.name} x ${line.quantity}`;
      const subtotal = printDocument.createElement('span');
      subtotal.textContent = this.i18n.formatCurrency(line.subtotal) ?? '';
      item.append(itemName, subtotal);
      content.append(item);
    }

    const totalsDivider = printDocument.createElement('hr');
    content.append(totalsDivider);
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.subtotal'),
      this.i18n.formatCurrency(receipt.subtotal) ?? '',
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.discount'),
      this.i18n.formatCurrency(receipt.discount) ?? '',
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.tax'),
      this.i18n.formatCurrency(receipt.tax) ?? '',
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.total'),
      this.i18n.formatCurrency(receipt.total) ?? '',
      'total',
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.method'),
      receipt.paymentMethod,
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.paid'),
      this.i18n.formatCurrency(receipt.amountPaid) ?? '',
    );
    this.appendPrintLine(
      printDocument,
      content,
      this.i18n.t('console.payment.changeDue'),
      this.i18n.formatCurrency(receipt.change) ?? '',
    );

    const footer = printDocument.createElement('p');
    footer.className = 'center footer';
    footer.textContent = this.i18n.t('console.payment.thankYou');
    content.append(footer);
    printDocument.body.replaceChildren(content);

    printWindow.addEventListener('afterprint', () => printWindow.close(), {
      once: true,
    });
    try {
      printWindow.focus();
      printWindow.print();
    } catch (error) {
      printWindow.close();
      this.notify.error(error);
    }
  }

  protected close(): void {
    this.dialogRef.close();
  }

  protected methodLabel(method: PaymentMethod): string {
    return this.i18n.t(`console.payment.methods.${method}`);
  }

  private async openConfirmation(data: ConfirmDialogData): Promise<boolean> {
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
      data,
      viewContainerRef: this.viewContainerRef,
    });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }

  private paymentConfirmationData(): ConfirmDialogData {
    const model = this.formModel();
    const total = this.i18n.formatCurrency(this.order.total) ?? '';
    const methodLabel = this.methodLabel(model.method);
    const methodDetails: Record<PaymentMethod, string> = {
      CASH: this.i18n.t('console.payment.cashConfirmation', {
        received: this.i18n.formatCurrency(model.amountTendered) ?? '',
        change: this.i18n.formatCurrency(this.cashChange()) ?? '',
      }),
      CARD: this.i18n.t('console.payment.cardConfirmation'),
      E_WALLET: this.i18n.t('console.payment.ewalletConfirmation'),
      QRIS: this.i18n.t('console.payment.qrisConfirmation'),
    };

    return {
      title: this.i18n.t('console.payment.recordConfirmationTitle'),
      subtitle: this.i18n.t('console.payment.manualCheck', {
        method: methodLabel,
      }),
      message: this.i18n.t('console.payment.confirmationMessage', {
        details: methodDetails[model.method],
        total,
      }),
      confirmText: this.i18n.t('console.payment.record'),
      cancelText: this.i18n.t('console.payment.reviewPayment'),
      icon: 'verified_user',
      tone: 'warning',
    };
  }

  private appendPrintLine(
    printDocument: Document,
    parent: HTMLElement,
    label: string,
    value: string,
    className = 'row',
  ): void {
    const row = printDocument.createElement('p');
    row.className = className;
    const labelElement = printDocument.createElement('span');
    labelElement.textContent = label;
    const valueElement = printDocument.createElement('span');
    valueElement.textContent = value;
    row.append(labelElement, valueElement);
    parent.append(row);
  }

  private clearPreview(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set('');
  }

  ngOnDestroy(): void {
    this.clearPreview();
  }
}
