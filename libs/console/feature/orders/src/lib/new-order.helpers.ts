import {
  calculateOrderTotals,
  CreateOrderSchema,
  type Product,
} from '@console/domain';
import { z } from 'zod';

export interface NewOrderCartLine {
  readonly product: Product;
  readonly quantity: number;
  readonly note: string;
}

/** Local draft of an unfinished new order, keyed to its owner user/workspace. */
export const NEW_ORDER_DRAFT_STORAGE_KEY = 'console.newOrderDraft.v1';

export const NewOrderDraftLineSchema = z
  .object({
    productId: z.string().min(1),
    quantity: z.number().int().positive().max(100_000),
    note: z.string().max(500),
  })
  .strict();

export const NewOrderDraftSchema = z
  .object({
    userId: z.string().min(1),
    workspaceId: z.string().min(1).nullable(),
    customerName: z.string().max(120),
    discountAmount: z.number().safe().int().nonnegative(),
    lines: z.array(NewOrderDraftLineSchema).max(500),
    updatedAt: z.string().min(1),
  })
  .strict();

export type NewOrderDraft = z.infer<typeof NewOrderDraftSchema>;
export type NewOrderDraftLine = z.infer<typeof NewOrderDraftLineSchema>;

export function readNewOrderDraft(): NewOrderDraft | null {
  try {
    const raw = globalThis.localStorage?.getItem(NEW_ORDER_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = NewOrderDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeNewOrderDraft(draft: NewOrderDraft): void {
  try {
    globalThis.localStorage?.setItem(
      NEW_ORDER_DRAFT_STORAGE_KEY,
      JSON.stringify(NewOrderDraftSchema.parse(draft)),
    );
  } catch {
    // Keep the in-memory cart usable when browser storage is unavailable.
  }
}

export function clearNewOrderDraft(): void {
  try {
    globalThis.localStorage?.removeItem(NEW_ORDER_DRAFT_STORAGE_KEY);
  } catch {
    // Nothing to clear when browser storage is unavailable.
  }
}

export function calculateNewOrderTotals(
  lines: readonly NewOrderCartLine[],
  discount = 0,
) {
  return calculateOrderTotals(
    lines.map(({ product, quantity }) => ({
      unitPrice: product.price,
      quantity,
    })),
    discount,
  );
}

export function buildCreateOrderInput(
  lines: readonly NewOrderCartLine[],
  customerName: string,
  discount: number,
) {
  return CreateOrderSchema.safeParse({
    customerName: customerName.trim() || undefined,
    discount,
    items: lines.map(({ product, quantity, note }) => ({
      productId: product.id,
      name: product.name,
      unitPrice: product.price,
      quantity,
      subtotal: product.price * quantity,
      note: note.trim() || undefined,
    })),
  });
}
