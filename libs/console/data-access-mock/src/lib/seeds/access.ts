import {
  ActivationProofMetadata,
  ActivationProofMetadataSchema,
  DEFAULT_WORKSPACE_ID,
  PasswordCredentialMetadata,
  PasswordCredentialMetadataSchema,
} from '@console/domain';

const SEED_TIMESTAMP = '2026-01-20T00:00:00Z';
const SEED_ACTIVATION_EXPIRY = '2027-12-31T23:59:59Z';
const PBKDF2_ITERATIONS = 100_000;

/**
 * Precomputed PBKDF2-SHA256 credential metadata for seeded mock users.
 * Raw passwords are intentionally excluded from persisted credential records:
 * dev passwords for local verification are documented in mock seed fixtures only
 * (`u-admin`: 000000-password, `u-owner-1`: 111111-password,
 * `u-cashier-1`: 123456-password, `u-cashier-2`: 222222-password,
 * `u-cashier-suspended`: 333333-password; Harbor fixtures:
 * `u-owner-harbor`: 444444-password, `u-cashier-harbor`: 555555-password,
 * `u-manager-harbor`: 666666-password).
 */
export const passwordCredentials: PasswordCredentialMetadata[] =
  PasswordCredentialMetadataSchema.array().parse([
    {
      userId: 'u-admin',
      algorithm: 'PBKDF2-SHA256',
      iterations: PBKDF2_ITERATIONS,
      salt: 'salt-u-admin',
      hash: 'a4607aaa36a7b98e057cdc3d8222086c2c2b7ee8f71c64ce4586453d1ebf9a4f',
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
      hash: '1762fd518418f2af57225300f6868587c3a0962bf9c60fdd79a06a8c17039de2',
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
      hash: '1a056971e051cd73aad9d1f720405c419aac36b6016a00921ef402c8292c57a5',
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
      hash: 'ec2044b5872c614cd0891deee748bb70ab23958a50bf63f6a0e10c051398dde4',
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
      hash: 'f5fd288f9afec1f210c9b2a990c6a76224b4fa8e0a0af55280d0048b3498df3c',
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
