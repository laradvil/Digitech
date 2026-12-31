import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const ACTIVATION_CODE_TTL_HOURS = 24;
export const PASSWORD_MAX_FAILED_ATTEMPTS = 5;
export const PASSWORD_COOLDOWN_MINUTES = 5;

/** Input-only password (trimmed, 8-128 chars); never persist raw password values. */
export const PasswordInputSchema = z
  .string()
  .trim()
  .min(PASSWORD_MIN_LENGTH, 'Password must be at least 8 characters.')
  .max(PASSWORD_MAX_LENGTH, 'Password must be at most 128 characters.');

export type PasswordInput = z.infer<typeof PasswordInputSchema>;

/** Input-only single-use activation code; never persist raw activation codes. */
export const ActivationCodeInputSchema = z
  .string()
  .trim()
  .min(6, 'Activation code is required.')
  .max(64, 'Activation code is too long.');

export type ActivationCodeInput = z.infer<typeof ActivationCodeInputSchema>;

/** Public login identifier (user handle or email). */
export const AccountIdentifierSchema = z
  .string()
  .trim()
  .lowercase()
  .min(2)
  .max(128);
export type AccountIdentifier = z.infer<typeof AccountIdentifierSchema>;

/** Persisted password credential metadata (salted hash only, never raw password). */
export const PasswordCredentialMetadataSchema = z
  .object({
    userId: IdSchema,
    algorithm: z.literal('PBKDF2-SHA256'),
    iterations: z.int().positive(),
    salt: z.string().min(1),
    hash: z.string().min(1),
    failedAttempts: z.int().nonnegative(),
    cooldownUntil: ISODateSchema.nullable(),
    enrolledAt: ISODateSchema,
    updatedAt: ISODateSchema,
  })
  .strict();

export type PasswordCredentialMetadata = z.infer<
  typeof PasswordCredentialMetadataSchema
>;

/** Persisted 24h single-use activation proof metadata (salted hash only). */
export const ActivationProofMetadataSchema = z
  .object({
    id: IdSchema,
    userId: IdSchema,
    workspaceId: WorkspaceIdSchema.nullable(),
    salt: z.string().min(1),
    codeHash: z.string().min(1),
    issuedByUserId: IdSchema,
    issuedAt: ISODateSchema,
    expiresAt: ISODateSchema,
    usedAt: ISODateSchema.nullable(),
    revokedAt: ISODateSchema.nullable(),
  })
  .strict();

export type ActivationProofMetadata = z.infer<
  typeof ActivationProofMetadataSchema
>;

export const PasswordSignInInputSchema = z.object({
  identifier: AccountIdentifierSchema,
  password: PasswordInputSchema,
});

export type PasswordSignInInput = z.infer<typeof PasswordSignInInputSchema>;

export const ActivateAccountInputSchema = z.object({
  identifier: AccountIdentifierSchema,
  activationCode: ActivationCodeInputSchema,
  password: PasswordInputSchema,
});

export type ActivateAccountInput = z.infer<typeof ActivateAccountInputSchema>;

export const UnlockSessionInputSchema = z.object({
  password: PasswordInputSchema,
});

export type UnlockSessionInput = z.infer<typeof UnlockSessionInputSchema>;
