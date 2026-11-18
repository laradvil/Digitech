import { z } from 'zod';

import { ISODateSchema } from './date';
import { IdSchema } from './id';
import { UserRoleSchema } from './user-role';

export const UserSchema = z.object({
  id: IdSchema,
  handle: z.string().min(2).max(32),
  role: UserRoleSchema,
  avatarUrl: z.url().nullable().default(null),
  bio: z.string().max(500).nullable().default(null),
  createdAt: ISODateSchema,
});

export type User = z.infer<typeof UserSchema>;
