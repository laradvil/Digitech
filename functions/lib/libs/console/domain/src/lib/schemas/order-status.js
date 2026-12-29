"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderStatusSchema = void 0;
const zod_1 = require("zod");
exports.OrderStatusSchema = zod_1.z
    .enum(['PENDING', 'PAID', 'CANCELED'])
    .default('PENDING');
//# sourceMappingURL=order-status.js.map