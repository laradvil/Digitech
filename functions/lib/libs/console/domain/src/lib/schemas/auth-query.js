"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthAuditPageSchema = exports.AuthAuditQuerySchema = exports.AuthInvitationPageSchema = exports.AuthInvitationQuerySchema = exports.WorkspaceMembershipPageSchema = exports.WorkspaceMembershipQuerySchema = exports.AuthQueryCursorSchema = exports.AuthQueryLimitSchema = exports.AUTH_QUERY_DEFAULT_LIMIT = exports.AUTH_QUERY_MAX_LIMIT = exports.AUTH_QUERY_MIN_LIMIT = void 0;
exports.makeAuthCursorPageSchema = makeAuthCursorPageSchema;
const zod_1 = require("zod");
const auth_audit_1 = require("./auth-audit");
const auth_identity_1 = require("./auth-identity");
const auth_invitation_1 = require("./auth-invitation");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Tenant-safe, cursor/limit-bounded Phase 00 auth read queries
 * (Plan Section B item 8).
 *
 * Every query carries an explicit tenant scope: the `workspaceId` key is
 * required on the schema (its value is nullable only to express the
 * global scope), so a caller cannot silently omit tenant scoping.
 * Whether a `null` (global) scope or a mismatched workspace is permitted
 * for the calling actor is decided by `authorizeAuthTenantQuery` in
 * `auth-authorization.ts` at the trusted boundary — adapters must run it
 * (together with `resolveTrustedActor`) before executing any query, and
 * Firestore rules/trusted functions must enforce the same scope so
 * cross-workspace data cannot leak through unscoped reads.
 */
exports.AUTH_QUERY_MIN_LIMIT = 1;
exports.AUTH_QUERY_MAX_LIMIT = 100;
exports.AUTH_QUERY_DEFAULT_LIMIT = 50;
/** Bounded page size; defaults to `AUTH_QUERY_DEFAULT_LIMIT`. */
exports.AuthQueryLimitSchema = zod_1.z
    .int()
    .min(exports.AUTH_QUERY_MIN_LIMIT)
    .max(exports.AUTH_QUERY_MAX_LIMIT)
    .default(exports.AUTH_QUERY_DEFAULT_LIMIT);
/** Opaque provider-neutral cursor (adapter-encoded, never a record ID). */
exports.AuthQueryCursorSchema = zod_1.z.string().trim().min(1).max(512);
/**
 * Canonical cursor page result. `nextCursor` is `null` on the last page;
 * `limit` echoes the server-applied bound.
 */
function makeAuthCursorPageSchema(itemSchema) {
    return zod_1.z
        .object({
        items: zod_1.z.array(itemSchema),
        nextCursor: exports.AuthQueryCursorSchema.nullable(),
        limit: exports.AuthQueryLimitSchema,
    })
        .strict();
}
exports.WorkspaceMembershipQuerySchema = zod_1.z
    .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    status: auth_identity_1.MembershipStatusSchema.optional(),
    role: auth_identity_1.WorkspaceRoleSchema.optional(),
    userId: id_1.IdSchema.optional(),
    cursor: exports.AuthQueryCursorSchema.optional(),
    limit: exports.AuthQueryLimitSchema,
})
    .strict();
exports.WorkspaceMembershipPageSchema = makeAuthCursorPageSchema(auth_identity_1.WorkspaceMembershipSchema);
exports.AuthInvitationQuerySchema = zod_1.z
    .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    status: auth_invitation_1.InvitationStatusSchema.optional(),
    purpose: auth_invitation_1.InvitationPurposeSchema.optional(),
    invitedRole: auth_identity_1.WorkspaceRoleSchema.optional(),
    email: auth_identity_1.AuthEmailAddressSchema.optional(),
    cursor: exports.AuthQueryCursorSchema.optional(),
    limit: exports.AuthQueryLimitSchema,
})
    .strict();
exports.AuthInvitationPageSchema = makeAuthCursorPageSchema(auth_invitation_1.AuthInvitationSchema);
exports.AuthAuditQuerySchema = zod_1.z
    .object({
    /** Explicit tenant scope: workspace ID, or `null` for global (`ADMIN`) scope only. */
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    operation: auth_audit_1.AuthAuditOperationSchema.optional(),
    targetType: auth_audit_1.AuthAuditTargetTypeSchema.optional(),
    targetId: id_1.IdSchema.optional(),
    actorUserId: id_1.IdSchema.optional(),
    fromTimestamp: date_1.ISODateSchema.optional(),
    toTimestamp: date_1.ISODateSchema.optional(),
    cursor: exports.AuthQueryCursorSchema.optional(),
    limit: exports.AuthQueryLimitSchema,
})
    .strict()
    .superRefine((query, context) => {
    if (query.fromTimestamp !== undefined &&
        query.toTimestamp !== undefined &&
        Date.parse(query.fromTimestamp) > Date.parse(query.toTimestamp)) {
        context.addIssue({
            code: 'custom',
            message: 'The audit query start timestamp must not be after its end timestamp.',
            path: ['fromTimestamp'],
        });
    }
});
exports.AuthAuditPageSchema = makeAuthCursorPageSchema(auth_audit_1.AuthAuditEventSchema);
//# sourceMappingURL=auth-query.js.map