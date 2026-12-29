"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccessAuditQuerySchema = exports.RecordAccessAuditInputSchema = exports.AccessAuditEventSchema = exports.AccessAuditTargetTypeSchema = exports.AccessAuditActionSchema = exports.ACCESS_AUDIT_ACTIONS = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
exports.ACCESS_AUDIT_ACTIONS = [
    'USER_CREATED',
    'USER_UPDATED',
    'USER_SUSPENDED',
    'USER_REACTIVATED',
    'USER_ROLE_ASSIGNED',
    'ACTIVATION_CODE_ISSUED',
    'ACTIVATION_CODE_REISSUED',
    'ACTIVATION_CODE_REVOKED',
    'USER_ACTIVATED',
    'PIN_RESET_INITIATED',
    'PIN_ENROLLED',
    'ROLE_CREATED',
    'ROLE_UPDATED',
    'ROLE_ARCHIVED',
    'ROLE_GRANTS_UPDATED',
];
exports.AccessAuditActionSchema = zod_1.z.enum(exports.ACCESS_AUDIT_ACTIONS);
exports.AccessAuditTargetTypeSchema = zod_1.z.enum([
    'USER',
    'ROLE',
    'GRANT',
    'MEMBERSHIP',
]);
exports.AccessAuditEventSchema = zod_1.z.object({
    id: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    actorId: id_1.IdSchema,
    action: exports.AccessAuditActionSchema,
    targetType: exports.AccessAuditTargetTypeSchema,
    targetId: id_1.IdSchema,
    summary: zod_1.z.string().trim().min(1).max(500),
    changes: zod_1.z.record(zod_1.z.string(), zod_1.z.unknown()).nullable().default(null),
    timestamp: date_1.ISODateSchema,
});
exports.RecordAccessAuditInputSchema = exports.AccessAuditEventSchema.omit({
    id: true,
    timestamp: true,
});
exports.AccessAuditQuerySchema = zod_1.z.object({
    workspaceId: workspace_1.WorkspaceIdSchema.nullable().optional(),
    action: exports.AccessAuditActionSchema.optional(),
    targetType: exports.AccessAuditTargetTypeSchema.optional(),
    targetId: id_1.IdSchema.optional(),
});
//# sourceMappingURL=access-audit.js.map