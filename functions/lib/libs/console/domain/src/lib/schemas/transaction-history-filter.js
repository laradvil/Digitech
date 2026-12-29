"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionHistoryFilterSchema = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
exports.TransactionHistoryFilterSchema = zod_1.z.object({
    status: zod_1.z.enum(['SUCCEEDED', 'CANCELED']).optional(),
    cashierId: id_1.IdSchema.optional(),
    dateFrom: date_1.ISODateSchema.optional(),
    dateTo: date_1.ISODateSchema.optional(),
    page: zod_1.z.int().positive().optional(),
    pageSize: zod_1.z.int().positive().optional(),
});
//# sourceMappingURL=transaction-history-filter.js.map