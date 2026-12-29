"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QuerySchema = void 0;
const zod_1 = require("zod");
exports.QuerySchema = zod_1.z.object({
    search: zod_1.z.string().trim().toLowerCase().default(''),
    pageIndex: zod_1.z.int().nonnegative().default(0),
    pageSize: zod_1.z.int().nonnegative().default(5),
    sort: zod_1.z.string().default('createdAt'),
});
//# sourceMappingURL=query.js.map