"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkspacePosIconSchema = exports.PosIconSchema = exports.BaseIconSchema = exports.POS_ICON_PRESETS = void 0;
const zod_1 = require("zod");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
exports.POS_ICON_PRESETS = [
    'add_box',
    'bakery_dining',
    'cake',
    'coffee',
    'cookie',
    'emoji_food_beverage',
    'fastfood',
    'icecream',
    'local_bar',
    'local_cafe',
    'lunch_dining',
    'ramen_dining',
    'restaurant',
    'set_meal',
];
exports.BaseIconSchema = zod_1.z.enum(exports.POS_ICON_PRESETS).and(zod_1.z.string());
exports.PosIconSchema = zod_1.z.union([
    exports.BaseIconSchema,
    zod_1.z.string().transform((val) => val),
]);
exports.WorkspacePosIconSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema,
    icon: exports.PosIconSchema,
});
//# sourceMappingURL=pos-icon-preset.js.map