import type {
  AcceptedOperation,
  AuthAuditPage,
  AuthAuditQuery,
  AuthInvitation,
  AuthInvitationPage,
  AuthInvitationQuery,
  AuthOperationResult,
  AuthSessionState,
  BootstrapFirstAdminOperationInput,
  ChangePasswordOperationInput,
  ConsumeInvitationOperationInput,
  EmailPasswordSignInInput,
  EmailPasswordSignInResult,
  EnrollTotpOperationInput,
  FirstAdminBootstrapState,
  InitiateAdminPasswordResetOperationInput,
  IssueInvitationOperationInput,
  LockSessionOperationInput,
  LockedSessionState,
  PasswordCredentialMetadata,
  PasswordResetRequestInput,
  PasswordUnlockResult,
  ReadSessionOperationInput,
  RecoverAdminSupportOperationInput,
  RefreshSessionOperationInput,
  ReissueInvitationOperationInput,
  RevokeAccountAccessOperationInput,
  RevokeInvitationOperationInput,
  RevokeMembershipOperationInput,
  RevokeSessionOperationInput,
  RevokedSessionState,
  SignOutOperationInput,
  SuspendMembershipOperationInput,
  TotpChallengeResult,
  TotpCredentialMetadata,
  TransferWorkspaceAccessOperationInput,
  UnauthenticatedSessionState,
  UnlockPasswordOperationInput,
  UpdateWorkspaceTransferPermissionOperationInput,
  VerifyTotpChallengeOperationInput,
  WorkspaceMembership,
  WorkspaceMembershipPage,
  WorkspaceMembershipQuery,
} from '@console/domain';

import type { RepoRequestOptions } from '../models/repo-options';

/**
 * Provider-neutral Phase 00 auth repository contract (Plan Section B).
 *
 * Additive beside the legacy PIN-based `AuthRepo`, which is preserved
 * unchanged for the existing console app. Mock and Firebase adapters
 * implement these identical operations and typed outcomes; no Firebase
 * SDK types or provider-specific claims appear here.
 *
 * Trusted-boundary rules every implementation must enforce:
 * - Actor identity is resolved solely from the verified session/token at
 *   the trusted boundary (`resolveTrustedActor` in `@console/domain`),
 *   never from caller-supplied user IDs, roles, grants, or memberships.
 *   No operation input carries actor authority fields, and strict input
 *   schemas reject any such extra fields.
 * - The active workspace is context, not authority: every protected
 *   operation revalidates membership and grants at commit time, and
 *   cross-workspace targets are denied (`authorizeAuthAction`).
 * - Authorization is deny-by-default and keeps platform `ADMIN`
 *   privileges separate from workspace grants; every `ADMIN` write and
 *   every authorization decision flagged `auditRequired` must produce an
 *   immutable audit event (redacted, server-timestamped).
 * - State-changing operations are idempotent by `idempotencyKey` and
 *   guarded by expected status/`updatedAt` tokens
 *   (`evaluateStateExpectation`): apply once, replay the stored result
 *   for duplicates, and reject stale expectations with `CONFLICT`
 *   without mutating. Credential-verification attempts (sign-in, TOTP
 *   challenge, unlock) are not key-idempotent; replay protection is the
 *   trusted boundary's rate limiting and attempt counters.
 * - Inputs are validated with the `@console/domain` Zod schemas
 *   (`safeParse`/`parseOrThrowRepoError`) and results are the typed
 *   bounded outcomes below — no raw passwords, activation codes, TOTP
 *   secrets/codes, bearer tokens, or provider objects in any result.
 *   Password/TOTP values exist only as transient operation inputs.
 */
export abstract class Phase00AuthRepo {
  /** Email + password sign-in; a verified `ADMIN` password yields `MFA_PENDING`, not access. */
  abstract signIn(
    input: EmailPasswordSignInInput,
    opts?: RepoRequestOptions,
  ): Promise<EmailPasswordSignInResult>;

  /** Confirm `ADMIN` TOTP enrollment; must complete before platform access is granted. */
  abstract enrollTotp(
    input: EnrollTotpOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<TotpCredentialMetadata>>;

  /** Verify the `ADMIN` TOTP challenge for an `MFA_PENDING` session. */
  abstract verifyTotpChallenge(
    input: VerifyTotpChallengeOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<TotpChallengeResult>;

  /**
   * Change password with current-password reauthentication (credential
   * changes only). On success the trusted boundary revokes the account's
   * other sessions (`SESS-05`); the current session stays valid.
   */
  abstract changePassword(
    input: ChangePasswordOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<PasswordCredentialMetadata>>;

  /** Manually lock the current session; identity/email context is retained. */
  abstract lockSession(
    input: LockSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<LockedSessionState>>;

  /** Password-only unlock of the current locked session (online verification). */
  abstract unlockPassword(
    input: UnlockPasswordOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<PasswordUnlockResult>;

  /** Explicit sign-out; clears identity/email context and protected state. */
  abstract signOut(
    input: SignOutOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<UnauthenticatedSessionState>>;

  /** Read the current state of a session reference at the trusted boundary. */
  abstract readSession(
    input: ReadSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>>;

  /** Refresh/revalidate a session (expiry, revocation, membership, grants). */
  abstract refreshSession(
    input: RefreshSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>>;

  /** Revoke a session (own, or privileged within authorization scope). */
  abstract revokeSession(
    input: RevokeSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<RevokedSessionState>>;

  /** One-time restricted first-`ADMIN` bootstrap; disabled after first use. */
  abstract bootstrapFirstAdmin(
    input: BootstrapFirstAdminOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<FirstAdminBootstrapState>>;

  /** Issue a one-time, email-bound invitation (7-day expiry). */
  abstract issueInvitation(
    input: IssueInvitationOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>>;

  /** Revoke a pending invitation; its link can no longer be consumed. */
  abstract revokeInvitation(
    input: RevokeInvitationOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>>;

  /** Reissue an invitation; the previous invitation/link is invalidated. */
  abstract reissueInvitation(
    input: ReissueInvitationOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>>;

  /** Consume an invitation: verify bound email, set password, activate. */
  abstract consumeInvitation(
    input: ConsumeInvitationOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>>;

  /** Self-service password-reset request; the outcome never reveals account existence. */
  abstract requestPasswordReset(
    input: PasswordResetRequestInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>>;

  /** `ADMIN`-initiated reset email; the `ADMIN` never sees or sets the password. */
  abstract initiateAdminPasswordReset(
    input: InitiateAdminPasswordResetOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>>;

  /** Transfer workspace access/ownership to another user (audited, notified). */
  abstract transferWorkspaceAccess(
    input: TransferWorkspaceAccessOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>>;

  /** Update workspace-level transfer permission (`ADMIN`, or owning `OWNER`). */
  abstract updateWorkspaceTransferPermission(
    input: UpdateWorkspaceTransferPermissionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>>;

  /** Second-person-approved support recovery of an unavailable platform `ADMIN`. */
  abstract recoverAdminSupport(
    input: RecoverAdminSupportOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>>;

  /** Suspend a workspace membership (workspace-scoped; last-`OWNER` guarded). */
  abstract suspendMembership(
    input: SuspendMembershipOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>>;

  /** Revoke a workspace membership (workspace-scoped; last-`OWNER` guarded). */
  abstract revokeMembership(
    input: RevokeMembershipOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>>;

  /** Revoke global account access (platform `ADMIN` only, audited). */
  abstract revokeAccountAccess(
    input: RevokeAccountAccessOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>>;

  /**
   * List workspace memberships within an explicit tenant scope.
   * Implementations must resolve the trusted actor and run
   * `authorizeAuthTenantQuery` first: workspace actors may only query
   * their own workspace; a `null` (global) scope is `ADMIN`-only.
   * Results are cursor/limit-bounded and never leak cross-workspace rows.
   */
  abstract listWorkspaceMemberships(
    query: WorkspaceMembershipQuery,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembershipPage>>;

  /** List invitations within an explicit tenant scope (see `listWorkspaceMemberships`). */
  abstract listInvitations(
    query: AuthInvitationQuery,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitationPage>>;

  /** List auth audit events within an explicit tenant scope (see `listWorkspaceMemberships`). */
  abstract listAuthAuditEvents(
    query: AuthAuditQuery,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthAuditPage>>;
}
