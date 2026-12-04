import {
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
} from '@angular/core';
import { form, FormField, min } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { NotificationService, PosCurrencyPipe } from '@lib/console-core';
import { AuthRepo, OrderStore } from '@lib/console-data-access';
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

import { decodeQrisImage } from '../qris-image-decoder';

interface PaymentFormModel {
  method: PaymentMethod;
  amountTendered: number;
  staticQrAttested: boolean;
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
  protected readonly auth = inject(AuthRepo);
  private readonly store = inject(OrderStore);
  private readonly notify = inject(NotificationService);

  protected readonly order = this.data;
  protected readonly formModel = signal<PaymentFormModel>({
    method: 'CASH',
    amountTendered: this.order.total,
    staticQrAttested: false,
  });
  protected readonly form = form(this.formModel, (schema) => {
    min(schema.amountTendered, this.order.total, {
      message: 'Cash received must cover the order total.',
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

  protected readonly canSubmit = computed(() => {
    if (this.submitting() || this.form().invalid()) return false;

    const model = this.formModel();
    if (model.method === 'CASH') {
      return model.amountTendered >= this.order.total;
    }
    if (model.method !== 'QRIS') return true;

    const scan = this.scannedPayload();
    if (!scan || !this.qrisAmountMatches()) return false;
    return scan.amount !== undefined || model.staticQrAttested;
  });

  private readonly requestId = crypto.randomUUID();

  constructor() {
    effect(() => {
      if (this.formModel().method !== 'QRIS') {
        this.form.staticQrAttested().value.set(false);
      }
    });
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
    this.previewUrl.set(URL.createObjectURL(file));

    try {
      const payload = await decodeQrisImage(file);
      const parsed = parseQrisPayload(payload);
      if (!parsed.success) throw new Error(parsed.error);
      this.scannedPayload.set(parsed.data);
      this.scanState.set('valid');
    } catch (error) {
      this.scanError.set(
        error instanceof Error ? error.message : 'Unable to scan this image.',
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

  protected async submitPayment(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.canSubmit()) return;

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
      this.notify.success('Mock payment recorded successfully.');
    } catch (error) {
      this.notify.error(error);
      this.submitError.set(
        error instanceof Error
          ? error.message
          : 'Unable to record this payment. Try again.',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected close(): void {
    this.dialogRef.close();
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
