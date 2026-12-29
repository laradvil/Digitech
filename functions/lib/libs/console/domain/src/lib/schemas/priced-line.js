"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PricedLineSchema = void 0;
const zod_1 = require("zod");
const money_1 = require("./money");
exports.PricedLineSchema = zod_1.z.object({
    unitPrice: money_1.MoneySchema,
    quantity: zod_1.z.number(),
});
//# sourceMappingURL=priced-line.js.map