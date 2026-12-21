import {
  type ISODate,
  type User,
  UserSchema,
} from '@console/domain';

import { createMockPhase00AuthSeed } from '../seeds/phase00-auth';

/**
 * Dev-mock actor/access bridge (Phase 00).
 *
 * The console access layer (`MockAccessEvaluator` via
 * `MockDataStoreContext.actorFromStore`) resolves actors by exact
 * `User.id` from the legacy mock database, but Phase 00 accounts live
 * only in the Phase 00 auth seed. Without a bridge a real Phase 00
 * session resolves to no stored actor, so it has no permissions and the
 * guards bounce it between `/console` and `/auth/sign-in`.
 *
 * This projects the Phase 00 seed identities into the legacy store:
 * - Identity comes from the Phase 00 seed only (`accounts` +
 *   `memberships`), so there is one source of truth (no duplicated list).
 * - Permissions are not duplicated: the projected users receive the
 *   existing built-in role assignment for their membership role
 *   (`createUserRoleAssignmentSeed` -> `ws-*:role-owner` etc.), whose
 *   grants are already seeded per workspace.
 *
 * Platform admins project as global `ADMIN`; workspace members project
 * once per active membership as `OWNER`/`CASHIER` in that workspace.
 * Non-active accounts are not projected (they cannot hold a session).
 */
export function phase00BridgeIdentities(nowIso: ISODate): User[] {
  const seed = createMockPhase00AuthSeed(nowIso);
  const users: User[] = [];

  for (const account of seed.accounts) {
    if (account.status !== 'ACTIVE') continue;

    if (account.platformAdmin) {
      users.push(
        UserSchema.parse({
          id: account.id,
          handle: account.id,
          displayName: account.id,
          email: account.email,
          role: 'ADMIN',
          status: 'ACTIVE',
          workspaceId: null,
          createdAt: account.createdAt,
        }),
      );
      continue;
    }

    for (const membership of seed.memberships) {
      if (
        membership.userId !== account.id ||
        membership.status !== 'ACTIVE'
      ) {
        continue;
      }
      users.push(
        UserSchema.parse({
          id: account.id,
          handle: account.id,
          displayName: account.id,
          email: account.email,
          role: membership.role,
          status: 'ACTIVE',
          workspaceId: membership.workspaceId,
          createdAt: account.createdAt,
        }),
      );
    }
  }

  return users;
}
