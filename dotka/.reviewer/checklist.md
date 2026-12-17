# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/auth-policy`
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] A1 actors/trust boundaries — §1 lists all six actors (unauthenticated user, workspace user, workspace OWNER, platform ADMIN, terminal/device, trusted backend/function), trust levels, authority boundaries, and trust-boundary rules.
- [x] A2 authentication model — §2 uses Firebase Auth native email/password, the six-character native policy with no extra character classes or client-only policy, provider-only storage, credential-change-only reauthentication, reset/change behavior, and enumeration/stuffing protections.
- [x] A3 domain distinctions — §3 separates authentication, workspace membership, authorization, session lock, and sign-out; lock retains identity/email/session context, sign-out clears it.
- [x] A4 shared-device threat model — §4 states assumptions, attacker capabilities/mitigations (unattended terminal, stolen session, storage tampering, device loss, credential exposure, offline brute force), and acceptable recovery paths.
- [x] A5 lifecycle states/transitions — §5.1–5.3 define account, workspace onboarding, and session states with legal transitions, including pending activation, suspended, revoked, disabled, deleted/retained audit identity; membership states are explicitly deferred to Plan Section B.
- [x] A6 anti-enumeration/rate limits/lockout — §6 defines generic bounded errors, trusted-boundary thresholds/cooldowns, escalation, and safe recovery from lockout.
- [x] A7 privileged recovery — §7 covers admin-initiated reset/transfer without password viewing/setting, last-OWNER protection, and unavailable-admin recovery with second-person approval, notification, and audit.
- [x] A8 platform ADMIN TOTP — §8 requires Identity Platform TOTP for every ADMIN sign-in, enrollment before ACTIVE admin state, no step-up for admin writes, and mock-only fake codes.
- [x] A9 session/offline behavior — §4, §5.3, and §9 cover 15m idle lock, 12h maximum age, password-only online unlock with revalidation, cross-tab/device revocation, reload behavior, offline retention, and expired/revoked return to sign-in.
- [x] A10 invite-only onboarding/bootstrap — §10 forbids public self-sign-up, defines one-time restricted bootstrap, ADMIN invites initial OWNER, OWNER invites members, one-time email-bound 7-day links, revoke/reissue with audit/notification, and pending workspace activation.
- [x] A11 terminology/invariants — §11 summarizes terminology and core invariants consistent with the contract.
- [x] Contract alignment — no contradictions found with `docs/roadmap/00-Auth/CONTRACT.md` or root `CONTRACT.md`; the policy treats the contracts as binding and does not duplicate them unnecessarily.
- [x] Scope — documentation-only; `git diff` shows only `POLICY.md` (new) plus the task board/update summary, with no application code, tests, UI, or styling changes.
- [x] Links — `./CONTRACT.md` and `./PLAN.md` resolve to existing files.
- [x] Builds/tests/linters — not applicable to a documentation-only change; no application code was built, tested, or linted, and no auto-fix was applied.

## Findings
- None.

## Suggestions
- Clarify §6 sign-in throttling scope: "per account/IP window" could mean only the account+IP combination; state whether limits are per account, per IP, or both, and whether there is a per-account lockout. The proposed 5/15m with 60s–15m exponential backoff is acceptable as a policy value (the contract sets no numbers).
- Add one transition-safety line: transitions must be idempotent or reject duplicate/replayed attempts, and actor authority/current state must be rechecked at commit time. The contract requires this; Section B contracts may own the implementation detail.
- Extend §11 audit wording to explicitly include credential resets and grant changes, and add redaction of credentials/secrets in audit events (contract invariants).
- Retitle §7 "Workspace OWNER / Member password reset" to "Password reset for workspace OWNER/member" so it does not read as OWNER/member-initiated resets; the body correctly says an ADMIN triggers the email.
- Reconcile authorship: the task board says POLICY.md was drafted by the Orchestrator, while the update summary attributes "tightened"/"clarified" edits to the Programmer. File ownership reserves roadmap/project documentation for the Orchestrator; have the Orchestrator confirm or record the final document.
