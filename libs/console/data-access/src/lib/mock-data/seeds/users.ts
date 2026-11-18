import { SchemaInput, UserRoleSchema, UserSchema } from '@lib/shared-domain';

export const user = (
  id: string,
  handle: string,
  role: SchemaInput<typeof UserRoleSchema>,
  extra: Partial<SchemaInput<typeof UserSchema>> = {},
): SchemaInput<typeof UserSchema> => ({
  id,
  handle,
  role,
  createdAt: '2026-01-20T00:00:00Z',
  ...extra,
});

export const users: SchemaInput<typeof UserSchema>[] = [
  user('u-admin', 'ArchivistPrime', 'ADMIN'),
  user('u-owner-1', 'WatchmanKeeper', 'OWNER', {
    bio: 'I am the owner',
  }),
  user('u-cashier-1', 'PulseJudge', 'CASHIER'),
  user('u-cashier-2', 'HalfCrab', 'CASHIER', { bio: 'Glitch hunter.' }),
];
