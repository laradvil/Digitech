"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentMethodSchema = void 0;
const zod_1 = require("zod");
exports.PaymentMethodSchema = zod_1.z.enum(['CASH', 'CARD', 'QRIS', 'E_WALLET']);
//# sourceMappingURL=payment-method.js.map