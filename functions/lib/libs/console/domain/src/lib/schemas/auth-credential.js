"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnlockSessionInputSchema = exports.ActivateAccountInputSchema = exports.PinSignInInputSchema = exports.ActivationProofMetadataSchema = exports.PinCredentialMetadataSchema = exports.AccountIdentifierSchema = exports.ActivationCodeInputSchema = exports.PinInputSchema = exports.PIN_COOLDOWN_MINUTES = exports.PIN_MAX_FAILED_ATTEMPTS = exports.ACTIVATION_CODE_TTL_HOURS = exports.PIN_PATTERN = exports.PIN_LENGTH = void 0;
const zod_1 = require("zod");
const date_1 = require("./date");
const id_1 = require("./id");
const workspace_1 = require("./workspace");
exports.PIN_LENGTH = 6;
exports.PIN_PATTERN = /^\d{6}$/;
exports.ACTIVATION_CODE_TTL_HOURS = 24;
exports.PIN_MAX_FAILED_ATTEMPTS = 5;
exports.PIN_COOLDOWN_MINUTES = 5;
/** Input-only exact 6-digit numeric PIN; never persist raw PIN values. */
exports.PinInputSchema = zod_1.z
    .string()
    .regex(exports.PIN_PATTERN, 'PIN must be exactly 6 numeric digits.');
/** Input-only single-use activation code; never persist raw activation codes. */
exports.ActivationCodeInputSchema = zod_1.z
    .string()
    .trim()
    .min(6, 'Activation code is required.')
    .max(64, 'Activation code is too long.');
/** Public login identifier (user handle or email). */
exports.AccountIdentifierSchema = zod_1.z
    .string()
    .trim()
    .lowercase()
    .min(2)
    .max(128);
/** Persisted PIN credential metadata (salted hash only, never raw PIN). */
exports.PinCredentialMetadataSchema = zod_1.z
    .object({
    userId: id_1.IdSchema,
    algorithm: zod_1.z.literal('PBKDF2-SHA256'),
    iterations: zod_1.z.int().positive(),
    salt: zod_1.z.string().min(1),
    hash: zod_1.z.string().min(1),
    failedAttempts: zod_1.z.int().nonnegative(),
    cooldownUntil: date_1.ISODateSchema.nullable(),
    enrolledAt: date_1.ISODateSchema,
    updatedAt: date_1.ISODateSchema,
})
    .strict();
/** Persisted 24h single-use activation proof metadata (salted hash only). */
exports.ActivationProofMetadataSchema = zod_1.z
    .object({
    id: id_1.IdSchema,
    userId: id_1.IdSchema,
    workspaceId: workspace_1.WorkspaceIdSchema.nullable(),
    salt: zod_1.z.string().min(1),
    codeHash: zod_1.z.string().min(1),
    issuedByUserId: id_1.IdSchema,
    issuedAt: date_1.ISODateSchema,
    expiresAt: date_1.ISODateSchema,
    usedAt: date_1.ISODateSchema.nullable(),
    revokedAt: date_1.ISODateSchema.nullable(),
})
    .strict();
exports.PinSignInInputSchema = zod_1.z.object({
    identifier: exports.AccountIdentifierSchema,
    pin: exports.PinInputSchema,
});
exports.ActivateAccountInputSchema = zod_1.z.object({
    identifier: exports.AccountIdentifierSchema,
    activationCode: exports.ActivationCodeInputSchema,
    pin: exports.PinInputSchema,
});
exports.UnlockSessionInputSchema = zod_1.z.object({
    pin: exports.PinInputSchema,
});
//# sourceMappingURL=auth-credential.js.map