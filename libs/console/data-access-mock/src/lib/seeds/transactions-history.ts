import { Order, Receipt, TransactionHistory } from '@console/domain';

import { orders } from './orders';
import { payments } from './payments';
import { receipts } from './receipts';
import { transactions } from './transactions';

const byId = <T extends { id: string }>(list: T[]) => {
  return new Map(list.map((x) => [x.id, x]));
};

export const transactionHistories: TransactionHistory[] = transactions
  .map((transaction) => {
    const paymentId = transaction.paymentId;
    const receiptId = transaction.receiptId;
    const order = byId(orders).get(transaction.orderId) as Order;
    const payment = paymentId ? byId(payments).get(paymentId) : undefined;
    const receipt = (receiptId ? byId(receipts).get(receiptId) : undefined) as
      | Receipt
      | undefined;
    return {
      workspaceId: transaction.workspaceId,
      transaction,
      order,
      payment,
      receipt,
    };
  })
  .sort((a, b) => {
    return b.transaction.completedAt.localeCompare(a.transaction.completedAt);
  });
