import {
  calculateOrderTotals,
  CreateOrderSchema,
  type Product,
} from '@lib/console-domain';

export interface NewOrderCartLine {
  readonly product: Product;
  readonly quantity: number;
  readonly note: string;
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
