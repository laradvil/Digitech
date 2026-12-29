"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UpdateOrdersStatusSchema = exports.CreateOrderSchema = exports.PaginatedOrderSchema = exports.OrderStatsSchema = exports.OrderQuerySchema = exports.OrderSortSchema = exports.OrderSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const money_1 = require("./money");
const order_item_1 = require("./order-item");
const order_status_1 = require("./order-status");
const paging_1 = require("./paging");
const query_1 = require("./query");
const workspace_1 = require("./workspace");
exports.OrderSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    customerName: zod_1.z.string().optional(),
    cashierId: id_1.IdSchema,
    cashierName: zod_1.z.string().optional(),
    items: zod_1.z.array(order_item_1.OrderItemSchema).min(1),
    subtotal: money_1.MoneySchema,
    discount: money_1.MoneySchema,
    tax: money_1.MoneySchema,
    total: money_1.MoneySchema,
    status: order_status_1.OrderStatusSchema,
    createdAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
    cancelReason: zod_1.z.string().optional(),
})
    .superRefine((order, context) => {
    const lineTotal = order.items.reduce((sum, item) => sum + item.subtotal, 0);
    if (lineTotal !== order.subtotal) {
        context.addIssue({
            code: 'custom',
            message: 'Order subtotal must equal the sum of its line subtotals.',
            path: ['subtotal'],
        });
    }
    if (order.discount > order.subtotal) {
        context.addIssue({
            code: 'custom',
            message: 'Order discount cannot exceed its subtotal.',
            path: ['discount'],
        });
    }
    if (order.total !== order.subtotal - order.discount + order.tax) {
        context.addIssue({
            code: 'custom',
            message: 'Order total must equal subtotal minus discount plus tax.',
            path: ['total'],
        });
    }
    if (order.status === 'CANCELED' && !order.cancelReason?.trim()) {
        context.addIssue({
            code: 'custom',
            message: 'Canceled orders must include a cancellation reason.',
            path: ['cancelReason'],
        });
    }
});
exports.OrderSortSchema = zod_1.z
    .enum(['time-desc', 'time-asc', 'createdAt'])
    .default('time-desc');
exports.OrderQuerySchema = query_1.QuerySchema.extend({
    cashierId: zod_1.z.string().trim().default(''),
    status: zod_1.z.enum(['PENDING', 'PAID', 'CANCELED']).optional(),
    dateFrom: date_1.ISODateSchema.optional(),
    dateTo: date_1.ISODateSchema.optional(),
    sort: exports.OrderSortSchema,
});
exports.OrderStatsSchema = zod_1.z.object({
    active: zod_1.z.int().nonnegative(),
    completed: zod_1.z.int().nonnegative(),
    canceled: zod_1.z.int().nonnegative(),
    totalVolume: zod_1.z.number().nonnegative(),
});
exports.PaginatedOrderSchema = (0, paging_1.makePaginatedSchema)(exports.OrderSchema);
exports.CreateOrderSchema = zod_1.z.object({
    cashierId: id_1.IdSchema.optional(),
    customerName: zod_1.z.string().max(120).optional(),
    items: zod_1.z.array(order_item_1.OrderItemSchema).min(1),
    discount: money_1.MoneySchema.optional(),
});
exports.UpdateOrdersStatusSchema = zod_1.z.object({
    orderIds: zod_1.z.array(id_1.IdSchema).min(1),
    status: zod_1.z.literal('CANCELED'),
    cancelReason: zod_1.z.string().optional(),
});
//# sourceMappingURL=order.js.map