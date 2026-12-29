"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.makePaginatedSchema = void 0;
const zod_1 = require("zod");
const makePaginatedSchema = (itemSchema) => {
    return zod_1.z.object({
        items: zod_1.z.array(itemSchema),
        pageIndex: zod_1.z.number().int().min(0),
        pageSize: zod_1.z.number().int().min(1),
        total: zod_1.z.number().int().min(0),
    });
};
exports.makePaginatedSchema = makePaginatedSchema;
//# sourceMappingURL=paging.js.map