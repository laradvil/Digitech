import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { WorkspaceIdSchema } from './workspace';

export const ACCESS_AUDIT_ACTIONS = [
  'USER_CREATED',
  'USER_UPDATED',
  'USER_SUSPENDED',
  'USER_REACTIVATED',
  'USER_ROLE_ASSIGNED',
  'ACTIVATION_CODE_ISSUED',
  'ACTIVATION_CODE_REISSUED',
  'ACTIVATION_CODE_REVOKED',
  'USER_ACTIVATED',
  'PASSWORD_RESET_INITIATED',
  'PASSWORD_ENROLLED',
  'ROLE_CREATED',
  'ROLE_UPDATED',
  'ROLE_ARCHIVED',
  'ROLE_GRANTS_UPDATED',
] as const;

export const AccessAuditActionSchema = z.enum(ACCESS_AUDIT_ACTIONS);
export type AccessAuditAction = z.infer<typeof AccessAuditActionSchema>;

export const AccessAuditTargetTypeSchema = z.enum([
  'USER',
  'ROLE',
  'GRANT',
  'MEMBERSHIP',
]);
export type AccessAuditTargetType = z.infer<typeof AccessAuditTargetTypeSchema>;

export const AccessAuditEventSchema = z.object({
  id: IdSchema,
  workspaceId: WorkspaceIdSchema.nullable(),
  actorId: IdSchema,
  action: AccessAuditActionSchema,
  targetType: AccessAuditTargetTypeSchema,
  targetId: IdSchema,
  summary: z.string().trim().min(1).max(500),
  changes: z.record(z.string(), z.unknown()).nullable().default(null),
  timestamp: ISODateSchema,
});

export type AccessAuditEvent = z.infer<typeof AccessAuditEventSchema>;

export const RecordAccessAuditInputSchema = AccessAuditEventSchema.omit({
  id: true,
  timestamp: true,
});

export type RecordAccessAuditInput = z.input<
  typeof RecordAccessAuditInputSchema
>;

export const AccessAuditQuerySchema = z.object({
  workspaceId: WorkspaceIdSchema.nullable().optional(),
  action: AccessAuditActionSchema.optional(),
  targetType: AccessAuditTargetTypeSchema.optional(),
  targetId: IdSchema.optional(),
});

export type AccessAuditQuery = z.input<typeof AccessAuditQuerySchema>;
