import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';

/** Seeded default workspace ID for Phase 10 single-workspace / mock operation. */
export const DEFAULT_WORKSPACE_ID = 'ws-default' as const;

export const WorkspaceIdSchema = IdSchema;
export type WorkspaceId = z.infer<typeof WorkspaceIdSchema>;

export const WorkspaceStatusSchema = z.enum(['SETUP_PENDING', 'READY']);
export type WorkspaceStatus = z.infer<typeof WorkspaceStatusSchema>;

export const WorkspaceSchema = z.object({
  id: WorkspaceIdSchema,
  name: z.string().trim().min(2).max(64),
  slug: z.string().trim().lowercase().min(2).max(64),
  status: WorkspaceStatusSchema.default('READY'),
  createdAt: ISODateSchema,
  updatedAt: ISODateSchema,
});

export type Workspace = z.infer<typeof WorkspaceSchema>;
