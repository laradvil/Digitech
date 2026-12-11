import {
  ActivationProofMetadata,
  ActivationProofMetadataSchema,
  DEFAULT_WORKSPACE_ID,
  PinCredentialMetadata,
  PinCredentialMetadataSchema,
} from '@lib/console-domain';

const SEED_TIMESTAMP = '2026-01-20T00:00:00Z';
const SEED_ACTIVATION_EXPIRY = '2027-12-31T23:59:59Z';
const PBKDF2_ITERATIONS = 100_000;

/**
 * Precomputed PBKDF2-SHA256 credential metadata for seeded mock users.
 * Raw PINs are intentionally excluded from persisted credential records:
 * dev PINs for local verification are documented in mock seed fixtures only
 * (`u-admin`: 000000, `u-owner-1`: 111111, `u-cashier-1`: 123456,
 * `u-cashier-2`: 222222, `u-cashier-suspended`: 333333; Harbor fixtures:
 * `u-owner-harbor`: 444444, `u-cashier-harbor`: 555555,
 * `u-manager-harbor`: 666666).
 */
export const pinCredentials: PinCredentialMetadata[] =
  PinCredentialMetadataSchema.array().parse([
    {
      userId: 'u-admin',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-admin',
      hash: '7d712e34886e06a2d6349c73245efbb1576841cb5e82cb1fcd3dd03b9ab3889c',
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      userId: 'u-owner-1',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-owner-1',
      hash: '93201d72a0d65140ee722e750c35e57fe9bb835cbd3af3bf861b3c71225ca48c',
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      userId: 'u-cashier-1',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-cashier-1',
      hash: '56d739629a0d5341f05c46baae9c3f3eaea1e71ff4cb898e38a145db7ba6e40a',
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      userId: 'u-cashier-2',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-cashier-2',
      hash: '72f78190d5096adb9142452e3baf28a429122a2bbcae630cd201e76c4d32b0c1',
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
    {
      userId: 'u-cashier-suspended',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-cashier-suspended',
      hash: 'cb7b9f7c2931736c46b3e8da1e644579c139ce36539e80b90f7aaa0b4195d967',
      failedAttempts: 0,
      cooldownUntil: null,
      enrolledAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    },
  ]);

/**
 * Precomputed PBKDF2-SHA256 activation proof for `u-cashier-pending`
 * (dev activation code: `ACTIVATE24`).
 */
export const activationProofs: ActivationProofMetadata[] =
  ActivationProofMetadataSchema.array().parse([
    {
      id: 'act-u-cashier-pending',
      userId: 'u-cashier-pending',
      workspaceId: DEFAULT_WORKSPACE_ID,
      salt: 'salt-act-u-cashier-pending',
      codeHash:
        'f66a9ac3e266cd8459306cb4a34a7cbb234c5ab7c068219444c926ac81448ae5',
      issuedByUserId: 'u-owner-1',
      issuedAt: SEED_TIMESTAMP,
      expiresAt: SEED_ACTIVATION_EXPIRY,
      usedAt: null,
      revokedAt: null,
    },
  ]);
