#!/usr/bin/env node
/**
 * Opt-in, fail-closed E2E verification of real Identity Platform TOTP
 * sign-in against the Phase 00 trusted boundary on the dedicated
 * non-production project `posisu-dev`.
 *
 * This is manual verification tooling, not a Vitest suite and not console
 * app code: nothing imports it, and the `demo-phase00` emulator wiring is
 * untouched. It refuses to touch the network (beyond a dry-run plan) unless
 * every gate in FIREBASE-TOTP-E2E.md is satisfied, including an explicit
 * developer-approval string for the concrete operations in the runbook.
 *
 * Secrets (password, TOTP secret/code, ID tokens) exist only in memory and
 * are never printed. See docs/roadmap/00-Auth/FIREBASE-TOTP-E2E.md.
 */
import { execFile } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  getMultiFactorResolver,
  multiFactor,
  signInWithEmailAndPassword,
  signOut,
  TotpMultiFactorGenerator,
} from 'firebase/auth';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

const TARGET_PROJECT_ID = 'posisu-dev';
const APPROVAL_VALUE = 'APPROVED_FOR_POSISU_DEV_TOTP_E2E';
const DRY_RUN = process.argv.includes('--dry-run');

const EnvSchema = z.object({
  POSISU_TOTP_E2E_TARGET_PROJECT_ID: z.literal(TARGET_PROJECT_ID),
  POSISU_TOTP_E2E_APPROVED: z.literal(APPROVAL_VALUE),
  FIREBASE_WEB_API_KEY: z.string().trim().min(1),
  POSISU_TOTP_E2E_FUNCTIONS_REGION: z.string().trim().min(1).optional(),
  POSISU_TOTP_E2E_KEEP_USER: z.enum(['0', '1']).optional(),
});

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Read `firebase.sign_in_second_factor` from decoded ID-token claims. */
function secondFactorClaim(claims) {
  if (!isRecord(claims) || !isRecord(claims.firebase)) return undefined;
  const value = claims.firebase.sign_in_second_factor;
  return typeof value === 'string' ? value : undefined;
}

function errorCode(error) {
  return isRecord(error) && typeof error.code === 'string'
    ? error.code
    : 'unknown';
}

// ---------------------------------------------------------------------------
// TOTP code generation (RFC 4226/6238). The enrollment `secretKey` is the
// Google-Authenticator-style base32 seed the SDK also embeds in QR URLs.
// ---------------------------------------------------------------------------

function decodeBase32(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let bitCount = 0;
  const bytes = [];
  for (const char of cleaned) {
    const value = alphabet.indexOf(char);
    if (value < 0) fail('TOTP secret is not valid base32.');
    bits = (bits << 5) | value;
    bitCount += 5;
    if (bitCount >= 8) {
      bytes.push((bits >>> (bitCount - 8)) & 0xff);
      bitCount -= 8;
    }
  }
  return Buffer.from(bytes);
}

function decodeSecret(secretKey) {
  const trimmed = secretKey.trim();
  // Base32 seeds (the documented otpauth `secret=` form) decode as base32;
  // anything else is treated as base64/base64url bytes.
  if (/^[A-Za-z2-7]+={0,6}$/.test(trimmed)) return decodeBase32(trimmed);
  return Buffer.from(trimmed, 'base64url');
}

const HMAC_ALGORITHMS = {
  SHA1: 'sha1',
  SHA256: 'sha256',
  SHA512: 'sha512',
};

async function waitForNextCodeWindow(secret) {
  // One-time codes cannot be replayed within the same window (the
  // enrollment code is consumed on use), so the challenge sign-in must
  // present a code from a later window, like a user waiting for the
  // next authenticator code.
  const periodMs = (secret.codeIntervalSeconds || 30) * 1000;
  const msIntoWindow = Date.now() % periodMs;
  await new Promise((resolve) =>
    setTimeout(resolve, periodMs - msIntoWindow + 250),
  );
}

function computeTotpCode(secret, { atMs = Date.now() } = {}) {
  const algorithm =
    HMAC_ALGORITHMS[secret.hashingAlgorithm?.toUpperCase() ?? 'SHA1'] ??
    fail(`Unsupported TOTP hashing algorithm: ${secret.hashingAlgorithm}`);
  const periodSeconds = secret.codeIntervalSeconds || 30;
  const codeLength = secret.codeLength || 6;
  const counter = Math.floor(atMs / 1000 / periodSeconds);
  const counterBytes = Buffer.alloc(8);
  counterBytes.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac(algorithm, decodeSecret(secret.secretKey))
    .update(counterBytes)
    .digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** codeLength).padStart(codeLength, '0');
}

// ---------------------------------------------------------------------------
// Firestore / Identity Toolkit Admin REST helpers (ADC bearer token).
// ---------------------------------------------------------------------------

function firestoreField(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  return fail(`Unsupported Firestore field value: ${typeof value}`);
}

function docUrl(collection, docId) {
  return `https://firestore.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/databases/(default)/documents/${collection}/${docId}`;
}

async function adminFetch(url, accessToken, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'X-Goog-User-Project': TARGET_PROJECT_ID,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => undefined);
  if (!response.ok) {
    fail(
      `Admin REST call failed (${response.status}) for ${init.method ?? 'GET'} ${url.split('?')[0]}: ${JSON.stringify(body ?? {}).slice(0, 300)}`,
    );
  }
  return body;
}

async function getAccessToken() {
  try {
    const { stdout } = await execFileAsync('gcloud', [
      'auth',
      'print-access-token',
    ]);
    const token = stdout.trim();
    assert(token.length > 0, 'gcloud returned an empty access token.');
    return token;
  } catch {
    return fail(
      'Could not obtain an ADC access token via `gcloud auth print-access-token`. Run `gcloud auth login` (see runbook prerequisites) and retry.',
    );
  }
}

const ProjectConfigSchema = z.object({
  mfa: z.object({
    state: z.string(),
    providerConfigs: z
      .array(
        z.object({
          state: z.string().optional(),
          totpProviderConfig: z
            .object({ adjacentIntervals: z.number().optional() })
            .optional(),
        }),
      )
      .optional(),
  }),
});

/** Assert the live MFA/TOTP configuration matches Phase 00 policy. */
async function assertProjectConfig(accessToken) {
  const raw = await adminFetch(
    `https://identitytoolkit.googleapis.com/admin/v2/projects/${TARGET_PROJECT_ID}/config`,
    accessToken,
  );
  const parsed = ProjectConfigSchema.safeParse(raw);
  assert(
    parsed.success,
    'Unexpected project config shape from Identity Toolkit.',
  );
  const { mfa } = parsed.data;
  assert(
    mfa.state === 'ENABLED',
    `Expected mfa.state=ENABLED on ${TARGET_PROJECT_ID}, got ${mfa.state ?? 'missing'}.`,
  );
  const totp = (mfa.providerConfigs ?? []).find(
    (config) => config.totpProviderConfig !== undefined,
  );
  assert(totp !== undefined, 'No TOTP provider config found on the project.');
  assert(
    totp.state === 'ENABLED',
    `Expected TOTP provider state=ENABLED, got ${totp.state ?? 'missing'}.`,
  );
  assert(
    totp.totpProviderConfig?.adjacentIntervals === 5,
    `Expected adjacentIntervals=5, got ${totp.totpProviderConfig?.adjacentIntervals ?? 'missing'}.`,
  );
}

/** Seed the same `accounts/{uid}` document bootstrapFirstAdmin writes. */
async function seedAdminAccount(accessToken, uid, email, nowIso) {
  const fields = {
    email,
    status: 'ACTIVE',
    platformAdmin: true,
    totpStatus: 'NOT_ENROLLED',
    totpEnrolledAt: null,
    passwordSetAt: nowIso,
    passwordChangedAt: null,
    authVersion: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await adminFetch(
    `${docUrl('accounts', uid)}?currentDocument.exists=false`,
    accessToken,
    {
      method: 'PATCH',
      body: JSON.stringify({
        fields: Object.fromEntries(
          Object.entries(fields).map(([key, value]) => [
            key,
            firestoreField(value),
          ]),
        ),
      }),
    },
  );
}

async function deleteDocumentsByUid(accessToken, collection, uid) {
  const raw = await adminFetch(
    `https://firestore.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/databases/(default)/documents:runQuery`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: collection }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'EQUAL',
              value: { stringValue: uid },
            },
          },
        },
      }),
    },
  );
  const rows = Array.isArray(raw) ? raw : [];
  for (const row of rows) {
    if (isRecord(row) && typeof row.document?.name === 'string') {
      const docPath = row.document.name.split('/documents/')[1];
      if (docPath) {
        await adminFetch(
          `https://firestore.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/databases/(default)/documents/${docPath}`,
          accessToken,
          { method: 'DELETE' },
        );
      }
    }
  }
}

async function cleanup(accessToken, auth, uid, { keepUser }) {
  if (keepUser) {
    console.log(
      `[cleanup] POSISU_TOTP_E2E_KEEP_USER=1 — leaving Auth user and Firestore documents for ${uid} in place.`,
    );
    return;
  }
  if (auth.currentUser) await signOut(auth).catch(() => undefined);
  const failures = [];
  const attempt = async (label, run) => {
    try {
      await run();
    } catch (error) {
      failures.push(
        `${label}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };
  await attempt('delete authSessions', () =>
    deleteDocumentsByUid(accessToken, 'authSessions', uid),
  );
  await attempt('delete accounts doc', () =>
    adminFetch(docUrl('accounts', uid), accessToken, { method: 'DELETE' }),
  );
  await attempt('delete Auth user', async () => {
    // Account endpoints live under /v1/projects/{id} (Admin SDK
    // user-management builder; /admin/v2 is config-only) and
    // batchDelete requires force=true, per
    // the Admin SDK request builder. The earlier /admin/v2/... URL
    // returned 404 live. Verify deletion with accounts:lookup.
    const raw = await adminFetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/accounts:batchDelete`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ localIds: [uid], force: true }),
      },
    );
    const errors = isRecord(raw) && Array.isArray(raw.errors) ? raw.errors : [];
    assert(
      errors.length === 0,
      `Auth batchDelete reported errors: ${JSON.stringify(errors).slice(0, 300)}`,
    );
    const lookup = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/accounts:lookup`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          'X-Goog-User-Project': TARGET_PROJECT_ID,
        },
        body: JSON.stringify({ localId: uid }),
      },
    );
    // Deletion is confirmed only by 404, or a well-formed 200 with no
    // users listed. Any other status, or a malformed 200 body, fails
    // cleanup rather than reporting a false pass. Messages carry the
    // HTTP status only — never the response body or credentials.
    assert(
      lookup.status === 404 || lookup.status === 200,
      `Auth lookup failed (HTTP ${lookup.status}); cannot confirm deletion.`,
    );
    if (lookup.status === 200) {
      const lookupBody = await lookup.json().catch(() => undefined);
      assert(
        isRecord(lookupBody),
        'Auth lookup returned a malformed body (HTTP 200); cannot confirm deletion.',
      );
      const { users } = lookupBody;
      assert(
        users === undefined || Array.isArray(users),
        'Auth lookup returned a malformed users field (HTTP 200); cannot confirm deletion.',
      );
      assert(
        users === undefined || users.length === 0,
        'Auth user still exists after batchDelete (lookup HTTP 200).',
      );
    }
  });
  if (failures.length > 0) {
    fail(
      `Cleanup incomplete for ${uid}:\n- ${failures.join('\n- ')}\nDelete the Auth user and accounts/authSessions documents manually (see runbook).`,
    );
  }
  console.log(
    '[cleanup] Disposable Auth user and Firestore documents removed.',
  );
}

// ---------------------------------------------------------------------------
// Main verification flow.
// ---------------------------------------------------------------------------

async function main() {
  const parsedEnv = EnvSchema.safeParse(process.env);
  if (!parsedEnv.success) {
    const issues = parsedEnv.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    if (DRY_RUN) {
      console.error(
        `[dry-run] Environment would fail closed: ${issues}\n[dry-run] No network calls or mutations were made.`,
      );
      process.exitCode = 1;
      return;
    }
    fail(
      `Refusing to run — environment gate failed (${issues}). ` +
        `Set POSISU_TOTP_E2E_TARGET_PROJECT_ID=${TARGET_PROJECT_ID}, ` +
        `POSISU_TOTP_E2E_APPROVED=${APPROVAL_VALUE} (only after developer approval), ` +
        'and FIREBASE_WEB_API_KEY from the registered web app. See FIREBASE-TOTP-E2E.md.',
    );
  }
  const env = parsedEnv.data;
  const region = env.POSISU_TOTP_E2E_FUNCTIONS_REGION ?? 'us-central1';
  const keepUser = env.POSISU_TOTP_E2E_KEEP_USER === '1';

  if (DRY_RUN) {
    console.log(
      [
        '[dry-run] Gates satisfied. Planned (no network calls or mutations made):',
        '  1. Read live project config; assert mfa.state=ENABLED, TOTP ENABLED, adjacentIntervals=5.',
        '  2. Create disposable Auth user; seed accounts/{uid} (platformAdmin, NOT_ENROLLED).',
        '  3. Password-only sign-in; assert no TOTP second-factor claim.',
        '  4. establishSession -> MFA_PENDING (password-only cannot reach ACTIVE).',
        '  5. Enroll real TOTP factor via TotpMultiFactorGenerator (secret in memory only).',
        '  6. Fresh password sign-in -> auth/multi-factor-required -> resolve TOTP challenge.',
        "  7. Assert firebase.sign_in_second_factor === 'totp'.",
        '  8. enrollTotp -> ENROLLED; verifyTotpChallenge -> AUTHENTICATED/ACTIVE.',
        '  9. establishSession with challenge token -> AUTHENTICATED/ACTIVE.',
        ' 10. Cleanup disposable user + accounts/sessions (unless KEEP_USER=1).',
      ].join('\n'),
    );
    return;
  }

  const accessToken = await getAccessToken();
  await assertProjectConfig(accessToken);
  console.log(
    '[target] Project config verified: MFA ENABLED, TOTP ENABLED (adjacentIntervals=5).',
  );

  const app = initializeApp({
    apiKey: env.FIREBASE_WEB_API_KEY,
    projectId: TARGET_PROJECT_ID,
    authDomain: `${TARGET_PROJECT_ID}.firebaseapp.com`,
  });
  const auth = getAuth(app);
  // Direct callable-protocol invocation (same pattern as the emulator
  // suite's callFunction): the SDK httpsCallable path returned HTTP 401
  // from the Cloud Run front end in the live run, so send an explicitly
  // refreshed ID token as the bearer header to the regional endpoint.
  const functionsBase = `https://${region}-${TARGET_PROJECT_ID}.cloudfunctions.net`;
  const call = async (name, data) => {
    const user = auth.currentUser;
    assert(user !== null, `Cannot call ${name}: no signed-in user.`);
    const idToken = await user.getIdToken(true);
    const response = await fetch(`${functionsBase}/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ data }),
    });
    const payload = await response.json().catch(() => undefined);
    const callableError =
      isRecord(payload) && isRecord(payload.error) ? payload.error : undefined;
    assert(
      response.ok && callableError === undefined,
      `Callable ${name} failed (HTTP ${response.status})` +
        (callableError
          ? `: ${String(callableError.status ?? callableError.message ?? 'unknown error')}`
          : '.'),
    );
    assert(
      isRecord(payload),
      `Callable ${name} returned a non-object response.`,
    );
    return payload.result ?? payload;
  };

  const runId = randomUUID();
  const email = `posisu-totp-e2e-${runId}@example.test`;
  const password = `${randomUUID()}${randomUUID()}`.replace(/-/g, '');
  let uid;
  let primaryError;
  try {
    // Create via the client SDK, then mark the email verified through
    // the Auth Admin API (mirroring bootstrapFirstAdmin's verified
    // Admin-created user): Identity Platform refuses TOTP enrollment
    // for unverified users, and no mailbox exists here to complete
    // email verification. Account endpoints live under
    // /v1/projects/{id} (user-management builder in the Admin SDK is
    // v1; /admin/v2 is project config only).
    const created = await createUserWithEmailAndPassword(auth, email, password);
    uid = created.user.uid;
    await adminFetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${TARGET_PROJECT_ID}/accounts:update`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ localId: uid, emailVerified: true }),
      },
    );
    console.log(`[setup] Disposable identity created (uid=${uid}).`);

    await seedAdminAccount(accessToken, uid, email, new Date().toISOString());
    console.log(
      '[setup] Seeded accounts doc: platformAdmin=true, totpStatus=NOT_ENROLLED.',
    );

    // 1) Password-only sign-in must not carry a TOTP second factor.
    const passwordUser = (
      await signInWithEmailAndPassword(auth, email, password)
    ).user;
    const passwordClaims = (await passwordUser.getIdTokenResult()).claims;
    assert(
      secondFactorClaim(passwordClaims) !== 'totp',
      'Password-only token unexpectedly carries a TOTP second-factor claim.',
    );

    // 2) The trusted boundary must only grant MFA_PENDING, never ACTIVE.
    const pending = await call('establishSession', {});
    assert(
      isRecord(pending) && pending.outcome === 'MFA_PENDING',
      `Expected establishSession MFA_PENDING, got ${JSON.stringify(pending)?.slice(0, 200) ?? 'unknown'}.`,
    );
    const pendingSession = pending.session;
    assert(
      isRecord(pendingSession) && typeof pendingSession.id === 'string',
      'MFA_PENDING result did not include a session id.',
    );
    const sessionId = pendingSession.id;
    console.log('[deny] Password-only ADMIN sign-in stopped at MFA_PENDING.');

    // 3) Enroll a real TOTP factor in Identity Platform.
    const user = auth.currentUser;
    assert(user !== null, 'Lost current user before TOTP enrollment.');
    const mfUser = multiFactor(user);
    const secret = await TotpMultiFactorGenerator.generateSecret(
      await mfUser.getSession(),
    );
    const enrollmentCode = computeTotpCode(secret);
    await mfUser.enroll(
      TotpMultiFactorGenerator.assertionForEnrollment(secret, enrollmentCode),
      'Posisu TOTP e2e (disposable)',
    );
    console.log('[enroll] Real TOTP factor enrolled in Identity Platform.');

    await waitForNextCodeWindow(secret);

    // 4) Fresh sign-in: password alone must now demand the TOTP challenge.
    await signOut(auth);
    let challengeUser;
    try {
      await signInWithEmailAndPassword(auth, email, password);
      fail('Expected auth/multi-factor-required on fresh password sign-in.');
    } catch (error) {
      assert(
        [
          'auth/multi-factor-required',
          'auth/multi-factor-auth-required',
        ].includes(errorCode(error)),
        `Expected multi-factor-required error, got ${errorCode(error)}.`,
      );
      const resolver = getMultiFactorResolver(auth, error);
      const hint = resolver.hints.find(
        (candidate) =>
          candidate.factorId === TotpMultiFactorGenerator.FACTOR_ID,
      );
      assert(hint !== undefined, 'No TOTP hint on the MFA resolver.');
      const assertion = TotpMultiFactorGenerator.assertionForSignIn(
        hint.uid,
        computeTotpCode(secret),
      );
      challengeUser = (await resolver.resolveSignIn(assertion)).user;
    }

    // 5) The resolved token must prove the TOTP second factor.
    const challengeClaims = (await challengeUser.getIdTokenResult()).claims;
    assert(
      secondFactorClaim(challengeClaims) === 'totp',
      'Challenge token is missing firebase.sign_in_second_factor=totp.',
    );
    console.log(
      '[challenge] TOTP sign-in resolved; second-factor claim verified.',
    );

    // 6) Trusted boundary: record enrollment, then activate the session.
    const enrolled = await call('enrollTotp', {
      sessionId,
      idempotencyKey: `totp-e2e-${runId}`,
    });
    assert(
      isRecord(enrolled) && enrolled.outcome === 'SUCCEEDED',
      `enrollTotp did not succeed: ${JSON.stringify(enrolled)?.slice(0, 200) ?? 'unknown'}.`,
    );
    const verified = await call('verifyTotpChallenge', { sessionId });
    assert(
      isRecord(verified) &&
        verified.outcome === 'AUTHENTICATED' &&
        isRecord(verified.session) &&
        verified.session.status === 'ACTIVE',
      `verifyTotpChallenge did not reach ACTIVE: ${JSON.stringify(verified)?.slice(0, 200) ?? 'unknown'}.`,
    );
    console.log(
      '[boundary] enrollTotp + verifyTotpChallenge -> AUTHENTICATED/ACTIVE.',
    );

    // 7) Direct establishment with a TOTP-verified token is ACTIVE outright.
    const established = await call('establishSession', {});
    assert(
      isRecord(established) &&
        established.outcome === 'AUTHENTICATED' &&
        isRecord(established.session) &&
        established.session.status === 'ACTIVE',
      `Direct establishSession did not reach ACTIVE: ${JSON.stringify(established)?.slice(0, 200) ?? 'unknown'}.`,
    );
    console.log(
      '[boundary] establishSession with TOTP token -> AUTHENTICATED/ACTIVE.',
    );
  } catch (error) {
    primaryError = error;
  }

  let cleanupError;
  if (uid !== undefined) {
    try {
      await cleanup(accessToken, auth, uid, { keepUser });
    } catch (error) {
      cleanupError = error;
    }
  }

  if (primaryError !== undefined) {
    if (cleanupError !== undefined) {
      console.error(
        `[cleanup] ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
      );
    }
    throw primaryError;
  }
  if (cleanupError !== undefined) throw cleanupError;
  console.log(
    '[pass] Real TOTP enrollment/sign-in verified against the trusted boundary.',
  );
}

main().catch((error) => {
  console.error(
    `[fail] ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
});
