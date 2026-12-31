# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p1t1-password-auth-contract`
**Round:** 2

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only scope (`apps/console`, `libs/console/**`); no touch/consume of `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/`; provider-neutral auth naming, Zod-validated inputs; reuse existing PBKDF2/cooldown/activation mechanisms, rename/replace only.
- Follows PROJECT.md Rules for the Programmer: reuse order respected; strict TypeScript; external/mock data validated with schemas (credential metadata schema carried over with password naming).
- Testing policy `shared`, `reviewer.unitTests=disabled`, task `Unit tests: not required`: no new unit tests; one pre-existing spec file received only literal compile-safe renames (see Notes, F1 flag) required by the renamed page method/i18n key; verification via typecheck/lint/build/existing specs.

### Changes

- Domain (`libs/console/domain/src/lib/schemas/auth-credential.ts`): removed `PIN_LENGTH`/`PIN_PATTERN`/`PinInputSchema`; added `PASSWORD_MIN_LENGTH=8`, `PASSWORD_MAX_LENGTH=128`, `PasswordInputSchema` (trimmed string, min 8 / max 128, with messages), `PasswordCredentialMetadata(Schema)`, `PasswordSignInInputSchema {identifier, password}`, `ActivateAccountInput.password`, `UnlockSessionInput.password`; renamed cooldown constants to `PASSWORD_MAX_FAILED_ATTEMPTS`/`PASSWORD_COOLDOWN_MINUTES`. Audit actions `PIN_RESET_INITIATED`→`PASSWORD_RESET_INITIATED`, `PIN_ENROLLED`→`PASSWORD_ENROLLED` (`access-audit.ts`); comment in `user.ts`.
- Contracts: `AuthRepo` — `signInWithPassword`, `activateWithPassword`, `reauthenticateWithPassword`, `enrollPassword(password)`, `getPasswordCooldownState`/`PasswordCooldownState`, invalidation reason `'PASSWORD_RESET'`; `UserManagementRepo` — `initiatePasswordReset(userId)` (clears password enrollment → `PENDING_ACTIVATION` + fresh 24h code). QA config field `pin`→`password` (`qa-accounts-config.ts`, `build-specifics/index.ts` dev accounts now `<old-pin>-password`, ≥8 chars).
- Mock (`data-access-mock`): `pinCredentials`→`passwordCredentials` throughout `mock-database.ts` (incl. `Seed`/`PersistedSnapshot`, `resetUserPassword`, `upsertPasswordCredentialRecord`, `recordFailedPasswordAttempt`, `resetPasswordAttempts`, messages), `mock-auth.repo.ts` (password sign-in/activate/unlock/enroll/cooldown, `PASSWORD_ENROLLED` audit, password wording), `mock-user-management.repo.ts` (`initiatePasswordReset`, `PASSWORD_RESET_INITIATED` audit, reactivate via `hasPassword`); seeds `access.ts`/`index.ts`/`users.ts` renamed with recomputed PBKDF2 hashes for the new dev passwords (`<old-pin>-password`; method validated by reproducing the prior `u-admin` hash before re-hashing).
- Consumers (compile-safe/minimal; UX polish remains P1T2): lockscreen signin/activate/lockscreen pages — `password` signal, password-length checks via `PASSWORD_MIN/MAX_LENGTH` constants, new repo methods, templates use `shell.auth.password`/`createPassword`/`passwordFormatError`, `account.password`, removed numeric `inputmode`; users page — `initiatePasswordReset(...)` with `users.confirmations.passwordReset*` keys, telemetry `AUTH.PASSWORD_RESET`, `users.reasons.passwordReset`.
- i18n (`apps/console/public/i18n/shell/{en,id}.json`, `users/{en,id}.json`): PIN keys/values replaced with password wording (en "password", id "kata sandi"; min-8-char messages); JSON re-validated after edits.

### Verification

- Inventory: repo-wide `git grep` for PIN identifiers/keys in `libs/console`, `apps/console`, `test` → **no matches remain** (remaining "pin" substrings are unrelated words, e.g. spinner/Pindahkan); no stale references to old symbols anywhere in the repo.
- Lint: `pnpm nx run-many -t lint --projects=@console/domain,@console/data-access,@console/data-access-mock,@console/feature-lockscreen,@console/feature-users,@app/console` → exit 0, **6/6 tasks succeeded** (re-run for 3 projects after oxfmt formatting also passed).
- Tests (existing specs only): `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Test Files 2 passed (2), Tests 4 passed (4)`.
- Build: ephemeral `pnpm nx sync` (pre-existing workspace-sync workaround, change reverted after) + `pnpm nx run @app/console:build:production` → exit 0, initial total **807.53 kB**, no budget warnings. AOT template type-checking covers renamed template bindings/keys used in templates.
- Format: `oxfmt` applied to the 4 hand-edited TS files flagged by `--check`; lint/tests re-run after.
- Excluded areas untouched: `git diff --name-only` contains no `apps/landing/`, `libs/landing/`, `libs/shared/ui/popover/`, `apps/image-cropper-demo/` files.

### Round 2 fix (review F2)

- Removed PIN-era HTML constraints from the password inputs in `libs/console/feature/lockscreen/src/lib/signin/signin.page.html`, `activate/activate.page.html`, and `lockscreen.page.html`: `maxlength="6"` → `maxlength="128"` (aligned with `PASSWORD_MAX_LENGTH`) and deleted `pattern="[0-9]{6}"`. `type="password"` and autocomplete (`current-password`/`new-password`) unchanged; other fields' maxlengths untouched. No other files changed this round; the existing spec file was not touched further (no new spec files introduced).
- Verification (Round 2): `@console/feature-lockscreen:lint` passed; production build (ephemeral `pnpm nx sync`, reverted after) exit 0, initial total **807.53 kB**. `git diff` for the three templates shows only the maxlength/pattern lines above.

### Notes for the Reviewer

- **F1 (resolved by developer decision, recorded on task board):** `libs/console/feature/users/src/lib/users.page.spec.ts` received exactly 3 literal renames — test title wording, `page.initiatePinReset`→`page.initiatePasswordReset`, expectation `'users.reasons.pinReset'`→`'users.reasons.passwordReset'` — required for compile/runtime correctness after the mandated contract/i18n renames (task-board scope explicitly lists "users page/spec references"). No assertion logic changed. Developer decision (task board): existing spec already has this minimal rename; do not touch that spec further; standing rule allows minimal adjustments to existing specs but never new spec files.
- Seed/QA passwords changed from 6-digit PINs to `<pin>-password` (e.g. admin QA login `archivistprime` / `000000-password`) because the new schema requires ≥8 chars; hashes recomputed with the existing PBKDF2-SHA256/100k scheme (validated against the old seed hash first). Suspended fixture `333333-password` likewise.
- Persisted mock DB snapshots (`console.mockDb.v1`) still use the old `pinCredentials` key in already-saved local snapshots; fresh seeds use `passwordCredentials` (snapshot fallback handles missing key). No migration added (mock-only, dev data).
- P1T2 may refine the actual password-field UX (e.g. visibility toggles); P1T1 kept templates otherwise unchanged.
