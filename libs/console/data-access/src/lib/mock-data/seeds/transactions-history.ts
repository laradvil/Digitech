import { paginate } from '@lib/shared-data-access';
import { TransactionHistory } from '@lib/shared-domain';

import { orders } from './orders';
import { payments } from './payments';
import { receipts } from './receipts';
import { transactions } from './transactions';

const byId = <T extends { id: string }>(list: T[]) => {
  return new Map(list.map((x) => [x.id, x]));
};

// By default sorted by newest first
const histories: TransactionHistory[] = transactions
  .map((transaction) => ({
    transaction,
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
    order: byId(orders).get(transaction.orderId)!,
    payment: transaction.paymentId
      ? byId(payments).get(transaction.paymentId)
      : undefined,
    receipt: transaction.receiptId
      ? byId(receipts).get(transaction.receiptId)
      : undefined,
  }))
  .sort((a, b) =>
    b.transaction.completedAt.localeCompare(a.transaction.completedAt),
  );

//export const transactionsHistory = paginate(histories);
// TODO: refine this!
export const transactionsHistory = histories;
