import { inject, Injectable, makeEnvironmentProviders, type Provider } from '@angular/core';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  Auth as FirebaseAuth,
  EmailAuthProvider,
  getAuth,
  getMultiFactorResolver,
  multiFactor,
  type MultiFactorError,
  type MultiFactorResolver,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  TotpMultiFactorGenerator,
  TotpSecret,
} from 'firebase/auth';
import { getFunctions, httpsCallable, type Functions } from 'firebase/functions';
import {
  parseOrThrowRepoError,
  Phase00AuthRepo,
  type RepoRequestOptions,
} from '@console/data-access';
import {
  AuthOperationErrorSchema,
  AuthSessionStateSchema,
  EmailPasswordSignInInputSchema,
  EmailPasswordSignInResultSchema,
  EnrollTotpOperationInputSchema,
  LockedSessionStateSchema,
  MfaPendingSessionStateSchema,
  PasswordUnlockResultSchema,
  ReadSessionOperationInputSchema,
  SignOutOperationInputSchema,
  UnlockPasswordOperationInputSchema,
  RefreshSessionOperationInputSchema,
  RevokeSessionOperationInputSchema,
  RevokedSessionStateSchema,
  TotpChallengeResultSchema,
  TotpCredentialMetadataSchema,
  UnauthenticatedSessionStateSchema,
  VerifyTotpChallengeOperationInputSchema,
  type AcceptedOperation,
  type AuthAuditPage,
  type AuthAuditQuery,
  type AuthInvitation,
  type AuthInvitationPage,
  type AuthInvitationQuery,
  type AuthOperationErrorCode,
  type AuthOperationResult,
  type AuthSessionState,
  type BootstrapFirstAdminOperationInput,
  type ChangePasswordOperationInput,
  type ConsumeInvitationOperationInput,
  type EmailPasswordSignInInput,
  type EmailPasswordSignInResult,
  type EnrollTotpOperationInput,
  type FirstAdminBootstrapState,
  type InitiateAdminPasswordResetOperationInput,
  type IssueInvitationOperationInput,
  type LockSessionOperationInput,
  type LockedSessionState,
  LockSessionOperationInputSchema,
  PasswordCredentialMetadata,
  type PasswordResetRequestInput,
  type PasswordUnlockResult,
  type ReadSessionOperationInput,
  type RecoverAdminSupportOperationInput,
  type RefreshSessionOperationInput,
  type ReissueInvitationOperationInput,
  type RevokeAccountAccessOperationInput,
  type RevokeInvitationOperationInput,
  type RevokeMembershipOperationInput,
  type RevokeSessionOperationInput,
  type RevokedSessionState,
  type SignOutOperationInput,
  type SuspendMembershipOperationInput,
  type TotpChallengeResult,
  type TotpCredentialMetadata,
  type TransferWorkspaceAccessOperationInput,
  type UnauthenticatedSessionState,
  type UnlockPasswordOperationInput,
  type UpdateWorkspaceTransferPermissionOperationInput,
  type VerifyTotpChallengeOperationInput,
  type WorkspaceMembership,
  type WorkspaceMembershipPage,
  type WorkspaceMembershipQuery,
} from '@console/domain';

import { FIREBASE_WEB_CONFIG } from './firebase-config';

const APP_NAME = 'phase00';
/** Matches the deployed boundary's MFA challenge lifetime. */
const MFA_CHALLENGE_TTL_MS = 10 * 60 * 1000;

/**
 * Production `Phase00AuthRepo` adapter (slice 1: credential/session path).
 *
 * Firebase SDK imports (App/Auth/Functions) are confined to this file.
 * Sign-in uses Firebase Auth email/password, then completes through the
 * trusted `establishSession` callable; every other slice-1 operation is
 * forwarded to its deployed callable and the returned data is validated
 * with the domain schemas before it becomes a provider-neutral outcome.
 * No authorization decision is made client-side, and Firebase error
 * codes are mapped to the same enumeration-safe domain codes (never
 * account-existence disclosures). Remaining operations are slice 2 and
 * fail safe with `SERVICE_UNAVAILABLE` for now.
 */
@Injectable()
export class FirebasePhase00AuthRepo extends Phase00AuthRepo {
  private readonly config = inject(FIREBASE_WEB_CONFIG);

  private app: FirebaseApp | null = null;
  private auth: FirebaseAuth | null = null;
  private functions: Functions | null = null;
  /** Captured when password sign-in stops at the MFA-required step. */
  private pendingMultiFactorResolver: MultiFactorResolver | null = null;
  /** Enrollment secret generated for display; consumed by enrollTotp. */
  private pendingTotpSecret: TotpSecret | null = null;

  override async signIn(
    input: EmailPasswordSignInInput,
    opts?: RepoRequestOptions,
  ): Promise<EmailPasswordSignInResult> {
    const validated = parseOrThrowRepoError(
      EmailPasswordSignInInputSchema,
      input,
    );
    const auth = this.ensureAuth();
    if (!auth) return failedSignIn('SERVICE_UNAVAILABLE');

    try {
      await withSignal(
        signInWithEmailAndPassword(
          auth,
          validated.email.trim(),
          validated.password,
        ),
        opts?.signal,
      );
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      if (
        firebaseCode(error) === 'auth/multi-factor-auth-required' &&
        auth
      ) {
        // Keep the resolver so verifyTotpChallenge can complete the
        // second factor with the entered code, then call the boundary.
        // Route to the MFA screen with a routing-only MFA_PENDING
        // session: no server session exists yet (the callable needs a
        // fully authenticated caller), so this placeholder is never
        // used as authority - verifyTotpChallenge resolves the second
        // factor first, then establishes the real boundary session.
        this.pendingMultiFactorResolver = getMultiFactorResolver(
          auth,
          error as MultiFactorError,
        );
        const now = new Date();
        return {
          outcome: 'MFA_PENDING',
          session: MfaPendingSessionStateSchema.parse({
            status: 'MFA_PENDING',
            id: `pending-mfa-${now.getTime()}`,
            userId: validated.email.trim(),
            email: validated.email.trim(),
            authenticatedAt: now.toISOString(),
            mfaChallengeExpiresAt: new Date(
              now.getTime() + MFA_CHALLENGE_TTL_MS,
            ).toISOString(),
          }),
        };
      }
      return failedSignIn(mapAuthErrorCode(error));
    }

    try {
      const data = await this.callFunction(
        'establishSession',
        {},
        opts?.signal,
      );
      return EmailPasswordSignInResultSchema.parse(data);
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      await firebaseSignOut(auth).catch(() => undefined);
      return failedSignIn('SERVICE_UNAVAILABLE');
    }
  }

  override async enrollTotp(
    input: EnrollTotpOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<TotpCredentialMetadata>> {
    const validated = parseOrThrowRepoError(
      EnrollTotpOperationInputSchema,
      input,
    );
    // Complete the second factor through Firebase Auth first: the
    // deployed callable proves enrollment from the verified token and
    // its strict schema carries no code field. The entered code is
    // asserted against a freshly generated TOTP secret via
    // assertionForEnrollment + multiFactor(user).enroll.
    const auth = this.ensureAuth();
    const user = auth?.currentUser ?? null;
    if (!auth || !user) {
      return { outcome: 'FAILED', error: { code: 'UNAUTHENTICATED' } };
    }
    try {
      const multiFactorUser = multiFactor(user);
      let secret = this.pendingTotpSecret;
      if (!secret) {
        const session = await withSignal(
          multiFactorUser.getSession(),
          opts?.signal,
        );
        secret = await withSignal(
          TotpMultiFactorGenerator.generateSecret(session),
          opts?.signal,
        );
      }
      this.pendingTotpSecret = null;
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(
        secret,
        validated.code,
      );
      await withSignal(multiFactorUser.enroll(assertion), opts?.signal);
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      return {
        outcome: 'FAILED',
        error: { code: mapEnrollErrorCode(error) },
      };
    }
    return this.callOperation('enrollTotp', {
      sessionId: validated.sessionId,
      idempotencyKey: validated.idempotencyKey,
    }, (value) => TotpCredentialMetadataSchema.parse(value), opts?.signal);
  }

  /**
   * Begins TOTP enrollment for display: generates the secret and returns
   * it plus its QR-code URL so the user can add it to an authenticator
   * app before entering a code. The generated secret is held in memory
   * only and consumed by the next `enrollTotp` call (or regenerated).
   * Intentional adapter-only extension (not part of the provider-neutral
   * repo contract): no feature component calls it in this task - wiring
   * it into the enrollment screen needs a separate approved scope.
   * Returns `null` when no Firebase user/config is available.
   */
  async beginTotpEnrollment(opts?: {
    signal?: AbortSignal;
  }): Promise<{ secretKey: string; qrCodeUrl: string } | null> {
    const auth = this.ensureAuth();
    const user = auth?.currentUser ?? null;
    if (!auth || !user) return null;
    const multiFactorUser = multiFactor(user);
    const session = await withSignal(
      multiFactorUser.getSession(),
      opts?.signal,
    );
    const secret = await withSignal(
      TotpMultiFactorGenerator.generateSecret(session),
      opts?.signal,
    );
    this.pendingTotpSecret = secret;
    return {
      secretKey: secret.secretKey,
      qrCodeUrl: secret.generateQrCodeUrl(user.email ?? undefined),
    };
  }

  override async verifyTotpChallenge(
    input: VerifyTotpChallengeOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<TotpChallengeResult> {
    const validated = parseOrThrowRepoError(
      VerifyTotpChallengeOperationInputSchema,
      input,
    );
    // If password sign-in stopped at the MFA-required step, complete
    // the second factor through the captured resolver first so the
    // caller's token carries it, then establish the real boundary
    // session and verify against it (the routing-only MFA_PENDING
    // placeholder id is never sent to the boundary). Without a
    // captured resolver (non-enforced projects) the callable is the
    // authority and is called directly with the domain session id.
    let sessionIdForVerify = validated.sessionId;
    if (this.pendingMultiFactorResolver) {
      const resolver = this.pendingMultiFactorResolver;
      const hint =
        resolver.hints.find((entry) => entry.factorId === 'totp') ??
        resolver.hints[0];
      if (!hint) {
        return {
          outcome: 'FAILED',
          error: { code: 'INVALID_OR_EXPIRED_PROOF' },
        };
      }
      try {
        const assertion = TotpMultiFactorGenerator.assertionForSignIn(
          hint.uid,
          validated.code,
        );
        await withSignal(resolver.resolveSignIn(assertion), opts?.signal);
        this.pendingMultiFactorResolver = null;
      } catch (error) {
        if (isAbort(error, opts?.signal)) throw error;
        return {
          outcome: 'FAILED',
          error: { code: mapCredentialErrorCode(error) },
        };
      }
      try {
        const established = EmailPasswordSignInResultSchema.parse(
          await this.callFunction('establishSession', {}, opts?.signal),
        );
        if (established.outcome === 'AUTHENTICATED') {
          return established;
        }
        if (established.outcome === 'FAILED') {
          return established;
        }
        // Only MFA_PENDING remains: verify against the real session.
        sessionIdForVerify = established.session.id;
      } catch (error) {
        if (isAbort(error, opts?.signal)) throw error;
        return {
          outcome: 'FAILED',
          error: { code: mapCredentialErrorCode(error) },
        };
      }
    }
    try {
      const data = await this.callFunction(
        'verifyTotpChallenge',
        { sessionId: sessionIdForVerify },
        opts?.signal,
      );
      return TotpChallengeResultSchema.parse(data);
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      return {
        outcome: 'FAILED',
        error: { code: mapCredentialErrorCode(error) },
      };
    }
  }

  override async lockSession(
    input: LockSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<LockedSessionState>> {
    const validated = parseOrThrowRepoError(
      LockSessionOperationInputSchema,
      input,
    );
    return this.callOperation(
      'lockSession',
      validated,
      (value) => LockedSessionStateSchema.parse(value),
      opts?.signal,
    );
  }

  override async unlockPassword(
    input: UnlockPasswordOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<PasswordUnlockResult> {
    const validated = parseOrThrowRepoError(
      UnlockPasswordOperationInputSchema,
      input,
    );
    const auth = this.ensureAuth();
    const user = auth?.currentUser ?? null;
    if (!auth || !user?.email) {
      return { outcome: 'FAILED', error: { code: 'INVALID_CREDENTIALS' } };
    }
    try {
      await withSignal(
        reauthenticateWithCredential(
          user,
          EmailAuthProvider.credential(user.email, validated.password),
        ),
        opts?.signal,
      );
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      return {
        outcome: 'FAILED',
        error: { code: mapAuthErrorCode(error) },
      };
    }
    try {
      const data = await this.callFunction(
        'unlockPassword',
        { sessionId: validated.sessionId },
        opts?.signal,
      );
      return PasswordUnlockResultSchema.parse(data);
    } catch (error) {
      if (isAbort(error, opts?.signal)) throw error;
      return {
        outcome: 'FAILED',
        error: { code: mapCredentialErrorCode(error) },
      };
    }
  }

  override async signOut(
    input: SignOutOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<UnauthenticatedSessionState>> {
    const validated = parseOrThrowRepoError(
      SignOutOperationInputSchema,
      input,
    );
    const result = await this.callOperation(
      'signOut',
      validated,
      (value) => UnauthenticatedSessionStateSchema.parse(value),
      opts?.signal,
    );
    if (result.outcome === 'SUCCEEDED' && this.auth) {
      await firebaseSignOut(this.auth).catch(() => undefined);
    }
    return result;
  }

  override async readSession(
    input: ReadSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    const validated = parseOrThrowRepoError(
      ReadSessionOperationInputSchema,
      input,
    );
    return this.callOperation(
      'readSession',
      validated,
      (value) => AuthSessionStateSchema.parse(value),
      opts?.signal,
    );
  }

  override async refreshSession(
    input: RefreshSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    const validated = parseOrThrowRepoError(
      RefreshSessionOperationInputSchema,
      input,
    );
    return this.callOperation(
      'refreshSession',
      validated,
      (value) => AuthSessionStateSchema.parse(value),
      opts?.signal,
    );
  }

  override async revokeSession(
    input: RevokeSessionOperationInput,
    opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<RevokedSessionState>> {
    const validated = parseOrThrowRepoError(
      RevokeSessionOperationInputSchema,
      input,
    );
    return this.callOperation(
      'revokeSession',
      validated,
      (value) => RevokedSessionStateSchema.parse(value),
      opts?.signal,
    );
  }

  // Slice 2 operations: fail safe until their callables are wired.

  override changePassword(
    _input: ChangePasswordOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<PasswordCredentialMetadata>> {
    return Promise.resolve(slice2Unavailable());
  }

  override bootstrapFirstAdmin(
    _input: BootstrapFirstAdminOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<FirstAdminBootstrapState>> {
    return Promise.resolve(slice2Unavailable());
  }

  override issueInvitation(
    _input: IssueInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override revokeInvitation(
    _input: RevokeInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override reissueInvitation(
    _input: ReissueInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override consumeInvitation(
    _input: ConsumeInvitationOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthSessionState>> {
    return Promise.resolve(slice2Unavailable());
  }

  override requestPasswordReset(
    _input: PasswordResetRequestInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override initiateAdminPasswordReset(
    _input: InitiateAdminPasswordResetOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override transferWorkspaceAccess(
    _input: TransferWorkspaceAccessOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    return Promise.resolve(slice2Unavailable());
  }

  override updateWorkspaceTransferPermission(
    _input: UpdateWorkspaceTransferPermissionOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override recoverAdminSupport(
    _input: RecoverAdminSupportOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override suspendMembership(
    _input: SuspendMembershipOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    return Promise.resolve(slice2Unavailable());
  }

  override revokeMembership(
    _input: RevokeMembershipOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembership>> {
    return Promise.resolve(slice2Unavailable());
  }

  override revokeAccountAccess(
    _input: RevokeAccountAccessOperationInput,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AcceptedOperation>> {
    return Promise.resolve(slice2Unavailable());
  }

  override listWorkspaceMemberships(
    _query: WorkspaceMembershipQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<WorkspaceMembershipPage>> {
    return Promise.resolve(slice2Unavailable());
  }

  override listInvitations(
    _query: AuthInvitationQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthInvitationPage>> {
    return Promise.resolve(slice2Unavailable());
  }

  override listAuthAuditEvents(
    _query: AuthAuditQuery,
    _opts?: RepoRequestOptions,
  ): Promise<AuthOperationResult<AuthAuditPage>> {
    return Promise.resolve(slice2Unavailable());
  }

  private ensureInitialized(): boolean {
    if (this.app && this.auth && this.functions) return true;
    if (!this.config.apiKey || !this.config.projectId) return false;
    try {
      this.app =
        getApps().find((app) => app.name === APP_NAME) ??
        initializeApp(this.config, APP_NAME);
      this.auth = getAuth(this.app);
      this.functions = getFunctions(this.app);
      return true;
    } catch {
      try {
        this.app = getApp(APP_NAME);
        this.auth = getAuth(this.app);
        this.functions = getFunctions(this.app);
        return true;
      } catch {
        return false;
      }
    }
  }

  private ensureAuth(): FirebaseAuth | null {
    return this.ensureInitialized() ? this.auth : null;
  }

  private async callFunction(
    name: string,
    data: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<unknown> {
    if (!this.ensureInitialized() || !this.functions) {
      throw new Error('Firebase adapter is not configured');
    }
    const callable = httpsCallable(this.functions, name);
    const result = await withSignal(callable(data), signal);
    return result.data;
  }

  private async callOperation<T>(
    name: string,
    data: Record<string, unknown>,
    parseValue: (value: unknown) => T,
    signal?: AbortSignal,
  ): Promise<AuthOperationResult<T>> {
    try {
      const result = await this.callFunction(name, data, signal);
      return parseOperationResult(result, parseValue);
    } catch (error) {
      if (isAbort(error, signal)) throw error;
      return {
        outcome: 'FAILED',
        error: { code: mapCallableErrorCode(error) },
      };
    }
  }
}

/** Composition-root provider: config token + adapter as `Phase00AuthRepo`. */
export function provideConsoleDataAccessFirebase(config: {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}): Provider[] {
  return [
    { provide: FIREBASE_WEB_CONFIG, useValue: config },
    { provide: Phase00AuthRepo, useClass: FirebasePhase00AuthRepo },
  ];
}

export function provideConsoleDataAccessFirebaseEnvironment(config: {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}): ReturnType<typeof makeEnvironmentProviders> {
  return makeEnvironmentProviders(provideConsoleDataAccessFirebase(config));
}

type SignInFailureCode =
  | 'INVALID_CREDENTIALS'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE';

function failedSignIn(code: SignInFailureCode): EmailPasswordSignInResult {
  return { outcome: 'FAILED', error: { code } };
}

function slice2Unavailable(): AuthOperationResult<never> {
  return { outcome: 'FAILED', error: { code: 'SERVICE_UNAVAILABLE' } };
}

function parseOperationResult<T>(
  data: unknown,
  parseValue: (value: unknown) => T,
): AuthOperationResult<T> {
  const record = data as { outcome?: unknown; value?: unknown; error?: unknown };
  if (record?.outcome === 'SUCCEEDED') {
    return { outcome: 'SUCCEEDED', value: parseValue(record.value) };
  }
  const error = AuthOperationErrorSchema.parse(record?.error);
  return { outcome: 'FAILED', error };
}

function withSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

function isAbort(error: unknown, signal?: AbortSignal): boolean {
  return (
    signal?.aborted === true ||
    (error instanceof DOMException && error.name === 'AbortError')
  );
}

function firebaseCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

/** Firebase Auth errors -> enumeration-safe domain sign-in codes. */
function mapAuthErrorCode(error: unknown): SignInFailureCode {
  switch (firebaseCode(error)) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
    case 'auth/user-disabled':
    case 'auth/requires-recent-login':
      return 'INVALID_CREDENTIALS';
    case 'auth/too-many-requests':
      return 'RATE_LIMITED';
    default:
      return 'SERVICE_UNAVAILABLE';
  }
}

/**
 * Callable (Functions) errors -> domain codes, generically. The SDK
 * prefixes codes with `functions/` (e.g. `functions/unauthenticated`),
 * which is stripped before matching.
 */
function mapCallableErrorCode(error: unknown): AuthOperationErrorCode {
  switch (functionsCode(error)) {
    case 'unauthenticated':
      return 'UNAUTHENTICATED';
    case 'permission-denied':
      return 'FORBIDDEN';
    case 'already-exists':
    case 'failed-precondition':
      return 'CONFLICT';
    case 'invalid-argument':
      return 'INVALID_OR_EXPIRED_PROOF';
    case 'resource-exhausted':
      return 'RATE_LIMITED';
    default:
      return 'SERVICE_UNAVAILABLE';
  }
}

type CredentialFailureCode =
  | 'INVALID_CREDENTIALS'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'INVALID_OR_EXPIRED_PROOF'
  | 'SESSION_EXPIRED'
  | 'SESSION_REVOKED';

/**
 * Callable/Auth errors for credential results (`TotpChallengeResult`,
 * `PasswordUnlockResult`), whose failures only allow `AuthFailure`
 * codes. Wrong/expired proofs and missing authentication collapse to
 * `INVALID_OR_EXPIRED_PROOF` (enumeration-safe, same family as the
 * deployed handlers' own wrong-code outcome).
 */
function mapCredentialErrorCode(error: unknown): CredentialFailureCode {
  switch (functionsCode(error) ?? firebaseCode(error)) {
    case 'resource-exhausted':
    case 'auth/too-many-requests':
      return 'RATE_LIMITED';
    case 'invalid-argument':
    case 'unauthenticated':
    case 'auth/invalid-verification-code':
    case 'auth/code-expired':
    case 'auth/missing-verification-code':
      return 'INVALID_OR_EXPIRED_PROOF';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'INVALID_CREDENTIALS';
    default:
      return 'SERVICE_UNAVAILABLE';
  }
}

/** Enrollment failures: a wrong code is an invalid proof, not unavailable. */
function mapEnrollErrorCode(error: unknown): AuthOperationErrorCode {
  switch (firebaseCode(error)) {
    case 'auth/invalid-verification-code':
    case 'auth/code-expired':
    case 'auth/missing-verification-code':
    case 'auth/invalid-verification-id':
      return 'INVALID_OR_EXPIRED_PROOF';
    case 'auth/requires-recent-login':
      return 'UNAUTHENTICATED';
    case 'auth/too-many-requests':
      return 'RATE_LIMITED';
    default:
      return mapCallableErrorCode(error);
  }
}

/** `functions/<core>` -> `<core>`; other codes pass through unchanged. */
function functionsCode(error: unknown): string | null {
  const code = firebaseCode(error);
  if (!code) return null;
  return code.startsWith('functions/') ? code.slice('functions/'.length) : code;
}
