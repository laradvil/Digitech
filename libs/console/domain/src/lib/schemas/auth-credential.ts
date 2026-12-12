import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const PIN_LENGTH = 6;
export const PIN_PATTERN = /^\d{6}$/;
export const ACTIVATION_CODE_TTL_HOURS = 24;
export const PIN_MAX_FAILED_ATTEMPTS = 5;
export const PIN_COOLDOWN_MINUTES = 5;

/** Input-only exact 6-digit numeric PIN; never persist raw PIN values. */
export const PinInputSchema = z
  .string()
  .regex(PIN_PATTERN, 'PIN must be exactly 6 numeric digits.');

export type PinInput = z.infer<typeof PinInputSchema>;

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

/** Persisted PIN credential metadata (salted hash only, never raw PIN). */
export const PinCredentialMetadataSchema = z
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

export type PinCredentialMetadata = z.infer<typeof PinCredentialMetadataSchema>;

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

export const PinSignInInputSchema = z.object({
  identifier: AccountIdentifierSchema,
  pin: PinInputSchema,
});

export type PinSignInInput = z.infer<typeof PinSignInInputSchema>;

export const ActivateAccountInputSchema = z.object({
  identifier: AccountIdentifierSchema,
  activationCode: ActivationCodeInputSchema,
  pin: PinInputSchema,
});

export type ActivateAccountInput = z.infer<typeof ActivateAccountInputSchema>;

export const UnlockSessionInputSchema = z.object({
  pin: PinInputSchema,
});

export type UnlockSessionInput = z.infer<typeof UnlockSessionInputSchema>;
