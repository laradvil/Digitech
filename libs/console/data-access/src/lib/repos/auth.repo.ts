import { Signal } from '@angular/core';
import type {
  AccountIdentifier,
  ActivateAccountInput,
  ISODate,
  Id,
  PinInput,
  PinSignInInput,
  UnlockSessionInput,
  User,
  WorkspaceId,
} from '@lib/shared-domain';

export interface AuthSessionResult {
  readonly user: User;
  readonly workspaceId: WorkspaceId;
}

export interface PinCooldownState {
  readonly failedAttempts: number;
  readonly cooldownUntil: ISODate | null;
  readonly isLockedOut: boolean;
}

export type SessionInvalidationReason =
  | 'USER_SUSPENDED'
  | 'PIN_RESET'
  | 'MEMBERSHIP_REVOKED'
  | 'GRANTS_CHANGED'
  | 'MANUAL';

export abstract class AuthRepo {
  /** Null = signed out (guest). */
  abstract readonly currentUser: Signal<User | null>;
  /** True when a remembered mock identity was restored but still needs PIN reauthentication. */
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
  abstract signInWithPin(input: PinSignInInput): Promise<AuthSessionResult>;
  abstract activateWithPin(
    input: ActivateAccountInput,
  ): Promise<AuthSessionResult>;
  abstract reauthenticateWithPin(input: UnlockSessionInput): Promise<void>;
  abstract requireReauthentication(): void;
  abstract enrollPin(pin: PinInput): Promise<void>;
  abstract getPinCooldownState(
    identifier?: AccountIdentifier,
  ): Promise<PinCooldownState>;
  abstract invalidateSession(reason?: SessionInvalidationReason): Promise<void>;
  abstract revalidateSession(): Promise<User | null>;
  abstract selectWorkspace(workspaceId: WorkspaceId): Promise<void>;
  abstract signOut(): Promise<void>;
}
