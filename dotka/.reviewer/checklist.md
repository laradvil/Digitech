# Review Checklist

> Written by the Reviewer or the developer.

**Branch:** `phase-00/firebase-dev-project-config`
**Base:** `main` (`e28391f`)
**Reviewed round:** 1
**Status:** `APPROVED`

## Checks

- [x] Review scope — reviewed round-1 working tree: untracked `.firebaserc`, `docs/roadmap/00-Auth/FIREBASE-SETUP.md`, `dotka/developer-lessons.md`; modified task board and update summary; `dotka/DEVELOPER.md` diff contains only the pre-existing developer edit (path quotes + `## New Task`), no programmer edits. No application code, emulator config, scripts, or `apps/landing`/`libs/landing/**` files changed.
- [x] `.firebaserc` — parses as JSON; `projects` is exactly `{"dev":"posisu-dev"}`; no `default`/production project; empty `targets`/`etags`; no credentials. `pnpm exec firebase use --json` reports the active project as `posisu-dev`.
- [x] Documentation accuracy — `FIREBASE-SETUP.md` and `developer-lessons.md` agree on project `posisu-dev`, Identity Platform, Email/Password enabled, `mfa.state = ENABLED` (not `MANDATORY`), TOTP provider `ENABLED` with `adjacentIntervals = 5`, SMS MFA not enabled (`mfa.enabledProviders` absent), web app registered with no client config values committed, alias `dev` → `posisu-dev`, emulator ports/scripts unchanged with `demo-phase00`, and no deployment to `posisu-dev`. Live Firebase state is not independently verifiable without console/API credentials; the documented configuration is the developer-authored record and the docs match it.
- [x] `dotka/developer-lessons.md` — records Fish commands (`set`, command substitution), the `mfa.state` correction, current configuration, emulator/deployment boundary, and secrets policy; no credential-like values (scanned for token/key/secret patterns). Cross-link from `FIREBASE-SETUP.md` resolves.
- [x] Emulator boundary — `package.json` `test:rules`/`test:functions` still pass `--project demo-phase00`; `firebase.json` unchanged (Auth 9099, Firestore 8080, Functions 5001, `singleProjectMode`); no deploy is part of the task.
- [x] Acceptance — all six criteria verified: alias-only `.firebaserc`; docs match Email/Password and TOTP and explain inspection; lessons record commands, corrections, configuration, and deployment boundary without credentials; emulator scripts still target `demo-phase00`; no production identifiers, secrets, or landing-scope files; no app code/UI/console Firebase integration.
- [x] Formatting — `oxfmt --check` clean on both Markdown notes; `.firebaserc` valid JSON. No build/test/lint applicable to configuration/documentation-only changes; no application code to compile or test.

## Findings (all resolved)

None.

## Suggestions (non-blocking, not fixed)

- Re-verify the live `posisu-dev` MFA/TOTP state and web-app registration in the console/Identity Toolkit before the Phase 00 backend freeze gate (roadmap E) if the developer's record needs independent confirmation.
- Optionally add the `smsRegionConfig` nuance from `developer-lessons.md` to `FIREBASE-SETUP.md`; not required for acceptance.
