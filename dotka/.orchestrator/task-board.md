# Task Board

> Written by the Orchestrator.

## Active Task

**Branch:** `phase-00/auth-domain-schemas`
**Base:** `phase-00/auth-policy`
**Roadmap reference:** [Phase 00 — Auth, Section B items 1–2 (Provider-neutral domain and API contracts)](../../docs/roadmap/00-Auth/PLAN.md#b-provider-neutral-domain-and-api-contracts)

### Goal
Define the Phase 00 provider-neutral Zod schemas and inferred TypeScript types in `libs/console/domain` for identity, account/membership/workspace/session lifecycles, authentication/TOTP challenges, lock/unlock, invitations/activation, recovery, revocation, and auth audit events, while preserving existing console app schemas and behavior.

### Scope
- Add new Phase 00 auth schema module(s) under `libs/console/domain/src/lib/schemas/` (and export them from `libs/console/domain/src/lib/schemas/index.ts` / `libs/console/domain/src/index.ts`).
- Cover:
  - Identity references & actor context (`ActorRef`, global vs workspace scope, email schema)
  - Account lifecycle status (`PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`, `REVOKED`, `DISABLED`, `DELETED`), workspace onboarding status (`PENDING`, `ACTIVE`), and workspace membership status/record
  - Credential & TOTP metadata (strictly metadata only; Firebase native 6-char min password input schema with no extra character-class requirements; current-password reauthentication input for credential change)
  - Session lifecycle state (`UNAUTHENTICATED`, `MFA_PENDING`, `ACTIVE`, `LOCKED`, `EXPIRED`, `REVOKED`), 15m idle / 12h max age constants, and lock/unlock input (password-only, no email field)
  - Authentication challenges & typed results (email+password sign-in, `ADMIN` TOTP enrollment/challenge, typed bounded error codes without enumeration)
  - Invite-only onboarding & bootstrap (7-day email-bound one-time invitation metadata, issue/revoke/reissue/consume inputs, first `ADMIN` bootstrap input/state)
  - Recovery & revocation (admin-initiated password reset request, workspace access transfer, unavailable `ADMIN` second-person support recovery, session/membership revocation)
  - Auth audit event schema (immutable actor, workspace, operation, target, server timestamp, redacted metadata—no secrets)
- Preserve existing `auth-credential.ts`, `user.ts`, `access-control.ts`, and `AuthRepo` compatibility so existing console app builds/tests remain unbroken.

### Acceptance criteria
- All schemas use Zod v4 conventions already used in `libs/console/domain`, export both `<Name>Schema` and inferred `<Name>` type, and use strict TypeScript (no `any`).
- No raw password, activation code, TOTP secret/code, bearer token, Firebase SDK object, or provider-specific claim appears in any persisted domain model or public result schema.
- Password validation enforces only the 6-character minimum (no extra character-class regex) per `CONTRACT.md` and `POLICY.md`.
- Unlock input schema accepts only password (no email or PIN).
- Existing `libs/console/domain` exports and console app behavior remain intact.
- Approved by Reviewer (including typecheck/lint/tests written by Reviewer) and committed by Programmer.

## Completed

| Branch | Summary |
| --- | --- |
| `phase-00/auth-policy` | Documented Phase 00 Auth policy and threat model (`docs/roadmap/00-Auth/POLICY.md`), commit `216c665`. |
