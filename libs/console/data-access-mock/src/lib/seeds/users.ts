import {
  DEFAULT_WORKSPACE_ID,
  SchemaInput,
  UserRoleSchema,
  UserSchema,
} from '@console/domain';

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
  status: 'ACTIVE',
  workspaceId: role === 'ADMIN' ? null : DEFAULT_WORKSPACE_ID,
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
  user(
    'u-cashier-pending',
    'neon-rookie',
    'Neon Rookie',
    'neonrookie.6767@gmail.com',
    'CASHIER',
    {
      status: 'PENDING_ACTIVATION',
      bio: 'Pending activation fixture for Phase 10 onboarding verification.',
    },
  ),
  user(
    'u-cashier-suspended',
    'paused-shift',
    'Paused Shift',
    'pausedshift.6767@gmail.com',
    'CASHIER',
    {
      status: 'SUSPENDED',
      bio: 'Suspended cashier fixture retaining stored password metadata.',
    },
  ),
];
