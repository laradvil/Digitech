import { Signal } from '@angular/core';
import type {
  AccountIdentifier,
  ActivateAccountInput,
  ISODate,
  Id,
  PasswordInput,
  PasswordSignInInput,
  UnlockSessionInput,
  User,
  WorkspaceId,
} from '@console/domain';

export interface AuthSessionResult {
  readonly user: User;
  readonly workspaceId: WorkspaceId;
}

/** Public (non-secret) profile of a staff member known on this tablet. */
export interface TabletUser {
  readonly id: Id;
  readonly handle: string;
  readonly displayName: string;
  readonly avatarUrl: string | null;
}

export interface PasswordCooldownState {
  readonly failedAttempts: number;
  readonly cooldownUntil: ISODate | null;
  readonly isLockedOut: boolean;
}

export type SessionInvalidationReason =
  | 'USER_SUSPENDED'
  | 'PASSWORD_RESET'
  | 'MEMBERSHIP_REVOKED'
  | 'GRANTS_CHANGED'
  | 'MANUAL';

export abstract class AuthRepo {
  /** Null = signed out (guest). */
  abstract readonly currentUser: Signal<User | null>;
  /** Staff who previously signed in on this tablet (public profile only, no secrets). */
  abstract readonly tabletUsers: Signal<readonly TabletUser[]>;
  /** True when the active session is locked and needs password reauthentication. */
  abstract readonly requiresReauthentication: Signal<boolean>;
  /** Resolved active workspace ID (`ws-default` for global ADMIN, owning workspace otherwise, null when signed out). */
  abstract readonly activeWorkspaceId: Signal<WorkspaceId | null>;
  /** Monotonic revision bumped when session, role assignment, or grants change. */
  abstract readonly sessionRevision: Signal<number>;

  /**
   * @deprecated Legacy compatibility entry point; implementations must reject
   * ID-only sign-in.
   */
  abstract signIn(userId: Id): Promise<void>;
  abstract signInWithPassword(
    input: PasswordSignInInput,
  ): Promise<AuthSessionResult>;
  abstract activateWithPassword(
    input: ActivateAccountInput,
  ): Promise<AuthSessionResult>;
  abstract reauthenticateWithPassword(input: UnlockSessionInput): Promise<void>;
  abstract requireReauthentication(): void;
  abstract enrollPassword(password: PasswordInput): Promise<void>;
  abstract getPasswordCooldownState(
    identifier?: AccountIdentifier,
  ): Promise<PasswordCooldownState>;
  abstract invalidateSession(reason?: SessionInvalidationReason): Promise<void>;
  abstract revalidateSession(): Promise<User | null>;
  abstract selectWorkspace(workspaceId: WorkspaceId): Promise<void>;
  abstract signOut(): Promise<void>;
}
