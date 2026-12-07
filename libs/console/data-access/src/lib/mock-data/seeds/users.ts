import { SchemaInput, UserRoleSchema, UserSchema } from '@lib/shared-domain';

export const user = (
  id: string,
  handle: string,
  displayName: string,
  email: string,
  role: SchemaInput<typeof UserRoleSchema>,
  extra: Partial<SchemaInput<typeof UserSchema>> = {},
): SchemaInput<typeof UserSchema> => ({
  id,
  handle,
  displayName,
  email,
  role,
  createdAt: '2026-01-20T00:00:00Z',
  ...extra,
});

export const users: SchemaInput<typeof UserSchema>[] = [
  user(
    'u-admin',
    'archivistprime',
    'Archivist Prime',
    'archivistprime.6767@gmail.com',
    'ADMIN',
    {
      bio: 'Admin of the world',
    },
  ),
  user(
    'u-owner-1',
    'watchmankeeper',
    'Watchman Keeper',
    'watchmankeeper.6767@gmail.com',
    'OWNER',
    {
      bio: 'I am the owner',
    },
  ),
  user(
    'u-cashier-1',
    'pulse-judge',
    'Pulse Judge',
    'pulsejudge.6767@gmail.com',
    'CASHIER',
    {
      bio: 'The best cashier of all time.',
    },
  ),
  user(
    'u-cashier-2',
    'half-crab',
    'Half Crab',
    'halfcrab.6767@gmail.com',
    'CASHIER',
    {
      bio: 'Glitch hunter da GOAT.',
    },
  ),
];
