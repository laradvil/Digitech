"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRODUCT_CATEGORY_COLOR_PRESETS = exports.ColorPresetSchema = void 0;
const zod_1 = require("zod");
exports.ColorPresetSchema = zod_1.z.object({
    name: zod_1.z.string().default('rose'),
    hex: zod_1.z.hex().or(zod_1.z.string()).default('#00000000'),
});
exports.PRODUCT_CATEGORY_COLOR_PRESETS = [
    { name: 'magenta', hex: '#FF0055' },
    { name: 'rose', hex: '#F43F5E' },
    { name: 'cyan', hex: '#00F0FF' },
    { name: 'cobalt', hex: '#3B82F6' },
    { name: 'lime', hex: '#A3E635' },
    { name: 'emerald', hex: '#10B981' },
    { name: 'violet', hex: '#A855F7' },
    { name: 'amber', hex: '#F59E0B' },
];
//# sourceMappingURL=product-category-color.js.map