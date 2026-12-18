# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-cloud-functions`
**Base:** `phase-00/firestore-rules` (`ad2df93`)
**Reviewed round:** 2
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed round-2 fixes (`functions/tsconfig.json` ignoreDeprecations + `@shared/utils` mapping, esbuild bundle/`main`, `test:functions` script/operator secret) and re-ran the build, `pnpm test:functions`, `pnpm test`, `pnpm test:rules`, typecheck/lint/oxfmt; no application-code changes by the reviewer.
- [x] Build/typecheck — `pnpm --filter @console/functions run build` exits 0 (`tsc --noEmit` + esbuild bundle, 909.8 kB → `lib/index.js`); standalone `require('./functions/lib/index.js')` loads 26 handler exports with no shims (domain/shared utils inlined; firebase-admin/functions external).
- [x] Runtime resolution — the bundled `lib/index.js` loads standalone; temporary shims removed; no node_modules shims committed.
- [x] Emulator tests — `pnpm test:functions` with JDK 25 passes 9/9 via the script (build + Functions emulator with the operator secret): bootstrap once/race/wrong secret, TOTP gating/5-failure revocation/cooldown, cross-workspace/last-owner, support-recovery self-approval/distinct approver, 5-failed-unlock locked-session-only, idempotent replay/no duplicate audit/stale CONFLICT, invitation consume/reuse/expiry, audit redaction. Bootstrap/regular use real tokens; TOTP/recovery/audit-list use raw handler `.run` synthesized tokens (documented; the Auth emulator rejects the reserved `firebase` claim).
- [x] Test integration — the script builds and sets `PHASE00_BOOTSTRAP_OPERATOR_SECRET`; the spec/config are wired; `pnpm test` 145/145; `pnpm test:rules` 23/23 with Java 25 on PATH; oxfmt clean; eslint 0 errors/0 warnings (test helper types cleaned).
- [x] Acceptance — build/typecheck clean, `pnpm test:functions` 9/9, existing suites green, lint/oxfmt clean; no open findings.

## Findings (all resolved)

1. **Resolved — build/typecheck.** Round 1 TS5107/TS2532/TS2339/TS2352/TS18048/TS2307 fixed with `ignoreDeprecations`, optional-chain/narrowing/safe casts, and the `@shared/utils` path mapping; build exits 0 and `tsc --noEmit` is clean.
2. **Resolved — runtime resolution.** The esbuild bundle inlines `@console/domain`/`@shared/utils` and externalizes firebase-admin/functions; `lib/index.js` loads standalone with 26 exports; temp shims removed.
3. **Resolved — test integration/script.** `test:functions` sets the operator secret and runs the spec; 9/9 pass; the TOTP raw-handler token overrides remain documented (the Auth emulator rejects the reserved claim).

No other open findings.

## Suggestions (non-blocking, not fixed)

- Add Java 25 to CI/README for `pnpm test:rules`/`pnpm test:functions` (firebase-tools 16 requirement).
- Keep the TOTP raw-handler token overrides documented or add a real Auth MFA/TOTP path if real tokens are required later.
