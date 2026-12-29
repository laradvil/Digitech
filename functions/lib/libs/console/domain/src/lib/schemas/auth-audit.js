"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AUTH_AUDIT_RETENTION_POLICY = exports.AUTH_AUDIT_RETENTION_MIN_DAYS = exports.AUTH_AUDIT_TRUSTED_WRITER = exports.AUTH_AUDIT_COVERAGE_MAP = exports.RecordAuthAuditInputSchema = exports.AuthAuditEventSchema = exports.AuthAuditMetadataSchema = exports.AuthAuditMetadataValueSchema = exports.AuthAuditTargetTypeSchema = exports.AUTH_AUDIT_TARGET_TYPES = exports.AuthAuditOperationSchema = exports.AUTH_AUDIT_OPERATIONS = void 0;
exports.isSecretBearingAuthAuditKey = isSecretBearingAuthAuditKey;
exports.isSecretLikeAuthAuditValue = isSecretLikeAuthAuditValue;
exports.redactAuthAuditMetadata = redactAuthAuditMetadata;
exports.getAuthAuditCoverage = getAuthAuditCoverage;
exports.isAuthAuditRequired = isAuthAuditRequired;
exports.isTrustedAuthAuditWriter = isTrustedAuthAuditWriter;
const zod_1 = require("zod");
const auth_identity_1 = require("./auth-identity");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
/**
 * Phase 00 auth audit event schema.
 *
 * Every privileged, lifecycle, membership, invitation, recovery, and
 * revocation transition is written as a trusted, immutable audit event
 * with actor, workspace, operation, target, and server timestamp
 * (POLICY §11). Metadata is redacted scalar detail only: credential or
 * secret-bearing keys are rejected, and values must never contain
 * passwords, codes, tokens, hashes, or other secret material.
 */
exports.AUTH_AUDIT_OPERATIONS = [
    'ADMIN_BOOTSTRAP_COMPLETED',
    'ADMIN_SUPPORT_RECOVERY_COMPLETED',
    'ADMIN_TOTP_ENROLLED',
    'INVITATION_ISSUED',
    'INVITATION_CONSUMED',
    'INVITATION_EXPIRED',
    'INVITATION_REVOKED',
    'INVITATION_REISSUED',
    'ACCOUNT_ACTIVATED',
    'ACCOUNT_SUSPENDED',
    'ACCOUNT_REINSTATED',
    'ACCOUNT_DISABLED',
    'ACCOUNT_REENABLED',
    'ACCOUNT_REVOKED',
    'ACCOUNT_DELETED',
    'MEMBERSHIP_CREATED',
    'MEMBERSHIP_ACTIVATED',
    'MEMBERSHIP_SUSPENDED',
    'MEMBERSHIP_REACTIVATED',
    'MEMBERSHIP_REVOKED',
    'ROLE_ASSIGNED',
    'ROLE_GRANTS_UPDATED',
    'PASSWORD_RESET_INITIATED',
    'PASSWORD_CHANGED',
    'WORKSPACE_CREATED',
    'WORKSPACE_ACTIVATED',
    'WORKSPACE_ACCESS_TRANSFERRED',
    'WORKSPACE_TRANSFER_PERMISSION_UPDATED',
    'SESSION_REVOKED',
];
exports.AuthAuditOperationSchema = zod_1.z.enum(exports.AUTH_AUDIT_OPERATIONS);
exports.AUTH_AUDIT_TARGET_TYPES = [
    'ACCOUNT',
    'WORKSPACE',
    'MEMBERSHIP',
    'INVITATION',
    'SESSION',
    'BOOTSTRAP',
];
exports.AuthAuditTargetTypeSchema = zod_1.z.enum(exports.AUTH_AUDIT_TARGET_TYPES);
/** Redacted scalar audit metadata values; nested objects/arrays are not audit detail. */
exports.AuthAuditMetadataValueSchema = zod_1.z.union([
    zod_1.z.string().max(500),
    zod_1.z.number(),
    zod_1.z.boolean(),
    zod_1.z.null(),
]);
exports.AuthAuditMetadataSchema = zod_1.z.record(zod_1.z.string().min(1).max(120), exports.AuthAuditMetadataValueSchema);
const SECRET_METADATA_KEYS = new Set([
    'password',
    'currentpassword',
    'newpassword',
    'token',
    'accesstoken',
    'refreshtoken',
    'idtoken',
    'bearer',
    'authorization',
    'cookie',
    'secret',
    'totpsecret',
    'code',
    'activationcode',
    'pin',
    'hash',
    'codehash',
    'salt',
    'passwordhash',
    'verifier',
]);
function normalizeMetadataKey(key) {
    return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}
const SECRET_METADATA_KEY_SUBSTRINGS = [
    'password',
    'passwd',
    'secret',
    'token',
    'authorization',
    'cookie',
    'credential',
    'apikey',
    'activationcode',
    'totp',
    'verifier',
    'passwordhash',
    'codehash',
    'privatekey',
    'sessionkey',
    'encryptionkey',
    'signingkey',
];
/**
 * Normalized key suffixes that denote secret material (`recoveryCode`,
 * `pinCode`, `cookieValue`, `passphrase`, `signature`, `otp`, ...).
 */
const SECRET_METADATA_KEY_SUFFIXES = [
    'code',
    'pin',
    'cookie',
    'passphrase',
    'signature',
    'otp',
];
/** True when a metadata key itself denotes credential/secret material. */
function isSecretBearingAuthAuditKey(key) {
    const normalized = normalizeMetadataKey(key);
    return (SECRET_METADATA_KEYS.has(normalized) ||
        SECRET_METADATA_KEY_SUBSTRINGS.some((part) => normalized.includes(part)) ||
        SECRET_METADATA_KEY_SUFFIXES.some((suffix) => normalized.endsWith(suffix)));
}
const UUID_VALUE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SECRET_ASSIGNMENT_PATTERN = /(password|passwd|secret|token|authorization|cookie|credential|api[_-]?key)\s*[:=]/i;
const LONG_TOKEN_PATTERN = /^[A-Za-z0-9_\-+/=]{32,}$/;
/**
 * True when a string metadata value looks like secret material even under
 * a benign key: bearer/JWT/assignment forms, or a long opaque token.
 * Ordinary identifiers (UUIDs) and short labels/reasons are not flagged.
 */
function isSecretLikeAuthAuditValue(value) {
    if (typeof value !== 'string') {
        return false;
    }
    const trimmed = value.trim();
    if (trimmed === '' || UUID_VALUE_PATTERN.test(trimmed)) {
        return false;
    }
    if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\./.test(trimmed)) {
        return true;
    }
    if (/bearer\s+\S+/i.test(trimmed)) {
        return true;
    }
    if (SECRET_ASSIGNMENT_PATTERN.test(trimmed)) {
        return true;
    }
    // Long opaque tokens mix digits/case/symbols; ordinary long kebab-case
    // labels (letters and hyphens only) are not secret-like.
    return (LONG_TOKEN_PATTERN.test(trimmed) &&
        (/\d/.test(trimmed) || /[A-Z]/.test(trimmed) || /[_+/=]/.test(trimmed)));
}
function hasSecretMetadataKey(metadata) {
    return Object.keys(metadata).some(isSecretBearingAuthAuditKey);
}
function hasSecretLikeMetadataValue(metadata) {
    return Object.values(metadata).some(isSecretLikeAuthAuditValue);
}
/**
 * Produces schema-valid audit metadata from untrusted adapter detail:
 * secret-bearing keys and secret-like values (under any key) are dropped,
 * non-scalar values are dropped rather than serialized, and surviving
 * strings are bounded to the schema maximum. Adapters must run metadata
 * through this helper before writing; the schema itself rejects anything
 * secret-bearing that slips through.
 */
function redactAuthAuditMetadata(metadata) {
    if (metadata == null) {
        return null;
    }
    const redacted = {};
    for (const [key, value] of Object.entries(metadata)) {
        if (key.length === 0 || key.length > 120) {
            continue;
        }
        if (isSecretBearingAuthAuditKey(key)) {
            continue;
        }
        if (typeof value === 'string') {
            if (isSecretLikeAuthAuditValue(value)) {
                continue;
            }
            redacted[key] = value.slice(0, 500);
        }
        else if (typeof value === 'number' ||
            typeof value === 'boolean' ||
            value === null) {
            redacted[key] = value;
        }
    }
    return redacted;
}
const AuthAuditEventBaseSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    actor: auth_identity_1.ActorRefSchema.nullable(),
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    operation: exports.AuthAuditOperationSchema,
    targetType: exports.AuthAuditTargetTypeSchema,
    targetId: id_1.IdSchema,
    serverTimestamp: date_1.ISODateSchema,
    metadata: exports.AuthAuditMetadataSchema.nullable(),
})
    .strict();
function authAuditIssues(event) {
    const issues = [];
    if (event.actor !== null &&
        event.actor.scope === 'WORKSPACE' &&
        event.workspaceId !== event.actor.workspaceId) {
        issues.push({
            message: 'A workspace actor audit event must be attributed to its own workspace.',
            path: ['workspaceId'],
        });
    }
    if (event.targetType === 'WORKSPACE' &&
        event.targetId !== event.workspaceId) {
        issues.push({
            message: 'A workspace target must match the event workspaceId.',
            path: ['targetId'],
        });
    }
    if (event.metadata !== null &&
        (hasSecretMetadataKey(event.metadata) ||
            hasSecretLikeMetadataValue(event.metadata))) {
        issues.push({
            message: 'Audit metadata must be redacted and must not contain credential or secret keys or values.',
            path: ['metadata'],
        });
    }
    return issues;
}
/**
 * Immutable auth audit event. `actor` is the verified-actor snapshot and
 * is `null` only for system-generated events (e.g. invitation expiry).
 * `serverTimestamp` is assigned by the trusted boundary, never the caller.
 */
exports.AuthAuditEventSchema = AuthAuditEventBaseSchema.superRefine((event, context) => {
    for (const issue of authAuditIssues(event)) {
        context.addIssue({
            code: 'custom',
            message: issue.message,
            path: [...issue.path],
        });
    }
});
/**
 * Trusted-boundary write input: the boundary assigns `id` and
 * `serverTimestamp`. Derived from the unrefined base schema because Zod
 * `.omit()` cannot be used on a refined object schema.
 */
exports.RecordAuthAuditInputSchema = AuthAuditEventBaseSchema.omit({
    id: true,
    serverTimestamp: true,
}).superRefine((event, context) => {
    for (const issue of authAuditIssues(event)) {
        context.addIssue({
            code: 'custom',
            message: issue.message,
            path: [...issue.path],
        });
    }
});
function coverage(operation, category) {
    return { operation, category, auditRequired: true };
}
/**
 * Required audited-operations map: every privileged, lifecycle,
 * membership, invitation, recovery, workspace, and revocation transition
 * in the closed operation enum must be written as an audit event.
 * Exhaustive by type — adding an operation without classifying it here
 * fails typechecking.
 */
exports.AUTH_AUDIT_COVERAGE_MAP = {
    ADMIN_BOOTSTRAP_COMPLETED: coverage('ADMIN_BOOTSTRAP_COMPLETED', 'PRIVILEGED'),
    ADMIN_SUPPORT_RECOVERY_COMPLETED: coverage('ADMIN_SUPPORT_RECOVERY_COMPLETED', 'RECOVERY'),
    ADMIN_TOTP_ENROLLED: coverage('ADMIN_TOTP_ENROLLED', 'PRIVILEGED'),
    INVITATION_ISSUED: coverage('INVITATION_ISSUED', 'INVITATION'),
    INVITATION_CONSUMED: coverage('INVITATION_CONSUMED', 'INVITATION'),
    INVITATION_EXPIRED: coverage('INVITATION_EXPIRED', 'INVITATION'),
    INVITATION_REVOKED: coverage('INVITATION_REVOKED', 'INVITATION'),
    INVITATION_REISSUED: coverage('INVITATION_REISSUED', 'INVITATION'),
    ACCOUNT_ACTIVATED: coverage('ACCOUNT_ACTIVATED', 'LIFECYCLE'),
    ACCOUNT_SUSPENDED: coverage('ACCOUNT_SUSPENDED', 'LIFECYCLE'),
    ACCOUNT_REINSTATED: coverage('ACCOUNT_REINSTATED', 'LIFECYCLE'),
    ACCOUNT_DISABLED: coverage('ACCOUNT_DISABLED', 'LIFECYCLE'),
    ACCOUNT_REENABLED: coverage('ACCOUNT_REENABLED', 'LIFECYCLE'),
    ACCOUNT_REVOKED: coverage('ACCOUNT_REVOKED', 'LIFECYCLE'),
    ACCOUNT_DELETED: coverage('ACCOUNT_DELETED', 'LIFECYCLE'),
    MEMBERSHIP_CREATED: coverage('MEMBERSHIP_CREATED', 'MEMBERSHIP'),
    MEMBERSHIP_ACTIVATED: coverage('MEMBERSHIP_ACTIVATED', 'MEMBERSHIP'),
    MEMBERSHIP_SUSPENDED: coverage('MEMBERSHIP_SUSPENDED', 'MEMBERSHIP'),
    MEMBERSHIP_REACTIVATED: coverage('MEMBERSHIP_REACTIVATED', 'MEMBERSHIP'),
    MEMBERSHIP_REVOKED: coverage('MEMBERSHIP_REVOKED', 'MEMBERSHIP'),
    ROLE_ASSIGNED: coverage('ROLE_ASSIGNED', 'MEMBERSHIP'),
    ROLE_GRANTS_UPDATED: coverage('ROLE_GRANTS_UPDATED', 'MEMBERSHIP'),
    PASSWORD_RESET_INITIATED: coverage('PASSWORD_RESET_INITIATED', 'RECOVERY'),
    PASSWORD_CHANGED: coverage('PASSWORD_CHANGED', 'LIFECYCLE'),
    WORKSPACE_CREATED: coverage('WORKSPACE_CREATED', 'WORKSPACE'),
    WORKSPACE_ACTIVATED: coverage('WORKSPACE_ACTIVATED', 'WORKSPACE'),
    WORKSPACE_ACCESS_TRANSFERRED: coverage('WORKSPACE_ACCESS_TRANSFERRED', 'WORKSPACE'),
    WORKSPACE_TRANSFER_PERMISSION_UPDATED: coverage('WORKSPACE_TRANSFER_PERMISSION_UPDATED', 'WORKSPACE'),
    SESSION_REVOKED: coverage('SESSION_REVOKED', 'SESSION'),
};
function getAuthAuditCoverage(operation) {
    return exports.AUTH_AUDIT_COVERAGE_MAP[operation];
}
/** True for every operation in the closed enum (all are required transitions). */
function isAuthAuditRequired(operation) {
    return exports.AUTH_AUDIT_COVERAGE_MAP[operation].auditRequired;
}
/**
 * Trusted-write ownership: audit events may be written only by the
 * trusted boundary (server-side account), never by clients. The boundary
 * assigns the event `id` and immutable `serverTimestamp` (see
 * `RecordAuthAuditInputSchema`) and runs metadata through
 * `redactAuthAuditMetadata` before writing.
 */
exports.AUTH_AUDIT_TRUSTED_WRITER = 'TRUSTED_BOUNDARY';
function isTrustedAuthAuditWriter(writer) {
    return writer === exports.AUTH_AUDIT_TRUSTED_WRITER;
}
/** Retention policy metadata for auth audit records. */
exports.AUTH_AUDIT_RETENTION_MIN_DAYS = 365;
exports.AUTH_AUDIT_RETENTION_POLICY = {
    minimumRetentionDays: exports.AUTH_AUDIT_RETENTION_MIN_DAYS,
    serverTimestampImmutable: true,
    deletedIdentityReference: 'RETAIN_REFERENCE_WITHOUT_CREDENTIALS',
};
//# sourceMappingURL=auth-audit.js.map