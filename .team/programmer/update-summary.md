# Programmer's Update Summary

## Instructions

> This section is `READONLY`. Only the developer may update it.

- Record your work under **Recent Changes Summary**.
- The summary covers the whole current task. Add review fixes without discarding earlier work.
- Replace it only when you start a new task.
- Keep it short: the summary becomes the commit description.

## Recent Changes Summary

**Branch:** `p1t2-password-auth-ui`
**Round:** 1

### Contract Compliance

- Follows Project Contract (`docs/contract.md` current version): console-only (`libs/console/feature/lockscreen/**` + console shell i18n); no touch/consume of excluded libs; reuse existing Material patterns (`matIconButton`+`mat-icon`+`matIconSuffix`, signals, Transloco `t(...)`) per PROJECT.md reuse order; no new components/dependencies.
- Testing policy `shared`, `reviewer.unitTests=disabled`, task `Unit tests: not required`, standing rule (never new spec files): no spec files created or edited; verification via lint/build/existing specs.

### Changes

- Verified no PIN remnants: word-level `git grep -i -w pin` over the lockscreen feature (TS+templates) and shell i18n → no matches; templates already use the P1T1 password model (password signal, `maxlength="128"`, no numeric pattern/inputmode, activation = code + set password, lock/unlock via password for current user, QA accounts use `account.password`).
- Added accessible show/hide password toggle to all three password fields (`libs/console/feature/lockscreen/src/lib/signin/`, `activate/`, and `lockscreen.page.*`): each page got `passwordVisible = signal(false)`, `togglePasswordVisibility()`, and `MatIconModule`; each template input now binds `[type]="passwordVisible() ? 'text' : 'password'"` (hidden by default, existing `autocomplete` (`current-password`/`new-password`) and `maxlength="128"` unchanged) with a `matIconButton`+`matIconSuffix` button (`type="button"`, so it never submits) showing `visibility`/`visibility_off`, `[attr.aria-pressed]="passwordVisible()"`, `[attr.aria-label]` switching between `shell.auth.showPassword`/`hidePassword`, disabled together with its form (`submitting()`/`unlocking()`).
- i18n: added `showPassword`/`hidePassword` to `apps/console/public/i18n/shell/en.json` ("Show/Hide password") and `id.json` ("Tampilkan/Sembunyikan kata sandi"); JSON re-validated after edits. No other i18n keys changed.

### Verification

- Lint: `pnpm nx run @console/feature-lockscreen:lint` → passed.
- Build: ephemeral `pnpm nx sync` (pre-existing workaround, reverted after) + `pnpm nx run @app/console:build:production` → exit 0, initial total **807.53 kB**, no budget warnings (AOT covers template bindings, dynamic input `type`, and icon-button usage).
- Existing targeted tests: `pnpm exec vitest run libs/console/feature/users/src/lib/users.page.spec.ts libs/console/feature/orders/src/lib/order-payment-dialog/order-payment-dialog.spec.ts` → `Tests 4 passed (4)` (no lockscreen specs exist; none created per standing rule).
- Format: `oxfmt` applied to the two templates it flagged; lint/build re-run after. Excluded areas untouched (`git diff --name-only` has no landing/popover/image-cropper-demo files).

### Notes for the Reviewer

- Toggle is native-button keyboard/focus accessible and sits after the input in tab order as a form-field suffix; activation keeps `autocomplete="new-password"`, sign-in/lock keep `current-password`.
- `aria-pressed=true` means "password currently shown"; the aria-label always names the action (Show/Hide), and the icon mirrors state — happy to adjust semantics if you prefer a different pattern.
- Visibility state is per-screen signal only (resets to hidden on navigation/reload); no contract/mock changes in this task.
