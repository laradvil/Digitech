# Development Guide — Authentication and Translation Catalogs

This guide covers the local Project Posisu console's mock authentication and workspace translation catalog workflows. It is for developers and reviewers working in development mode.

It does not describe production authentication. Production identity and account provisioning will be documented separately. Do not use the development credentials below in a production environment.

Authentication policy and security requirements are defined in [CONTRACT.md](./CONTRACT.md). The current implementation roadmap is in [CHECKLIST.md](./CHECKLIST.md).
Mermaid diagrams for the complete development authentication flows are in the [flowcharts directory](./flowcharts/README.md).

## Start the development console

Run the console with the repository's development target:

```sh
pnpm nx serve @app/console
```

The first console session starts signed out and opens the lock screen. After a successful sign-in, the mock auth layer remembers the user's ID until sign-out. A reload restores that user into a locked session and requires their PIN before resuming; the stored ID is not proof of authentication.

The console's mock database is configured without persistence by default. Users provisioned during a local run may need to be created again after a page reload.

## Development accounts

Use these seeded accounts for local verification. Enter either the handle or email with the listed PIN on the lock screen.

| State | Role | Handle | Email | Dev PIN |
| --- | --- | --- | --- | --- |
| Active | ADMIN | `archivistprime` | `archivistprime.6767@gmail.com` | `000000` |
| Active | OWNER | `watchmankeeper` | `watchmankeeper.6767@gmail.com` | `111111` |
| Active | CASHIER | `pulse-judge` | `pulsejudge.6767@gmail.com` | `123456` |
| Active | CASHIER | `half-crab` | `halfcrab.6767@gmail.com` | `222222` |
| Pending activation | CASHIER | `neon-rookie` | `neonrookie.6767@gmail.com` | No PIN yet; use activation code `ACTIVATE24` |
| Suspended | CASHIER | `paused-shift` | `pausedshift.6767@gmail.com` | `333333` (sign-in is blocked while suspended) |

The pending fixture's activation code expires at the end of 2027-12-31 UTC. It can be consumed once. To repeat activation testing after consuming it, provision a new pending user from the Users page or restore the mock seed.

## How to sign in

1. Open the console. If a workspace is already open, use the shell's lock control, then choose **Sign out `<user>`** before signing in as another user.
2. Enter an active user's handle or email.
3. Enter that user's exact six-digit numeric PIN.
4. Select **Login** or press Enter.
5. The console resolves the user's workspace and sends them to the first route they can access: Orders, Products, or Settings.

Global `ADMIN` users use the seeded default workspace (`ws-default`). Other users use their assigned workspace. Pending and suspended users cannot sign in. Failed sign-in messages are generic so they do not reveal whether an account exists or is active.

## How to activate a pending account

An authorized `ADMIN` or `OWNER` first provisions the account and gives its one-time activation code to the user.

1. On the lock screen, choose **Activate account**.
2. Enter the pending user's handle or email.
3. Enter the activation code received from the administrator.
4. Enter a new six-digit numeric PIN.
5. Select **Activate and sign in** or press Enter.

The activation code is valid for 24 hours and works once. Successful activation enrolls the PIN, changes the account to `ACTIVE`, signs the user in, and routes them to an authorized workspace page. Use the seeded `neon-rookie` account and `ACTIVATE24` code to exercise this flow.

## How an ADMIN or OWNER creates an account

1. Sign in as an `ADMIN` or `OWNER` and open **Users** from the navigation.
2. Select **Create User**.
3. Enter the handle, display name, email, and an assignable role. The account is created as `PENDING_ACTIVATION`.
4. Select **Create & Issue Code**.
5. Copy the activation code from the one-time reveal dialog and deliver it directly to the user. The code is shown only once; only its salted hash is stored.

The role list contains only roles the current administrator may assign. `OWNER` can provision users in their own workspace but cannot create or manage global `ADMIN` accounts or grant permissions they do not hold.

## How to reset a user's PIN

An authorized `ADMIN` or `OWNER` initiates resets from **Users**. They cannot view or choose the user's replacement PIN.

1. Find the user in the Users directory.
2. Open the user's actions menu and select **Initiate PIN reset**.
3. Review the confirmation. A reset removes the existing PIN, changes the user to `PENDING_ACTIVATION`, and invalidates their active sessions.
4. Confirm **Reset PIN & Issue Code**.
5. Copy and deliver the new activation code from the one-time dialog.
6. The user follows [How to activate a pending account](#how-to-activate-a-pending-account) to enroll a replacement PIN.

This reset flow also applies to an active account whose user has forgotten their PIN. There is no self-service PIN recovery form on the lock screen.

## How to reissue or revoke an activation code

For a pending user, an authorized administrator can use **Reissue Code** to generate a new 24-hour code. Reissuing invalidates all previous unused codes; copy and deliver the newly revealed code.

To invalidate codes without immediately issuing a replacement, open the user's actions menu and choose **Revoke activation code**, then confirm. The user cannot activate until an administrator reissues a code.

## How to unlock a locked session

An in-session lock keeps the signed-in user and workspace active. Enter that same user's six-digit PIN and select **Return to register** or press Enter. The lock screen does not offer account switching.

Manual locking is available from the shell's lock control. Inactivity locking uses the current user's configured timeout. The inactivity timer does not lock a signed-out console.

## How to leave a terminal signed out

On an in-session lock screen, select **Sign out `<user>`**. Signing out does not require the user's PIN. This is useful when handing an unattended terminal to another person.

If an unsaved New Order draft is open, the route's discard confirmation runs first. Confirming the discard signs out and clears the current draft; canceling the confirmation keeps the user signed in and the session locked. After sign-out, the next user must sign in with their own identifier and PIN.

## PIN cooldown and account status

- Five consecutive incorrect PIN attempts trigger a five-minute cooldown. This does not permanently suspend the account.
- During cooldown, wait five minutes before trying again. A successful PIN sign-in clears the failed-attempt count.
- A `SUSPENDED` account cannot sign in or unlock a session. An authorized administrator can reactivate it from **Users**. Reactivation returns it to `ACTIVE` when it has a PIN, or to `PENDING_ACTIVATION` when it does not.
- Account lifecycle and role changes are recorded in the workspace audit history on the Users page.

## Development flow quick reference

| Task | Where to start | Result |
| --- | --- | --- |
| Sign in | Public lock screen | PIN-authenticated session in the user's workspace |
| Activate a new user | Lock screen → **Activate account** | PIN enrollment and active session |
| Create a user | **Users** → **Create User** | Pending account and one-time activation code |
| Reset a forgotten PIN | **Users** → user actions → **Initiate PIN reset** | Pending account and replacement activation code |
| Resume a locked session | In-session lock screen | Same user and workspace resumed with PIN |
| Switch users | **Sign out `<user>`**, then sign in | Previous session ends before the next user's session begins |

## Translation catalog guidance — Development mode

Bundled English and Indonesian catalogs provide the defaults. In development
mode, an authorized global `ADMIN` can also draft and publish workspace-specific
overrides from **Settings → Translation**. Published overrides apply only to
the active workspace and locale. Production translation management is outside
this guide and will be documented separately.

### Catalog files and scopes

Use the catalog scope that owns the UI copy:

| Scope | Bundled files | Main content |
| --- | --- | --- |
| `common` | `apps/console/public/i18n/catalogs/common/{en,id}.json` | Shared labels, authentication copy, and image tools |
| `orders` | `apps/console/public/i18n/catalogs/orders/{en,id}.json` | Orders and payment |
| `products` | `apps/console/public/i18n/catalogs/products/{en,id}.json` | Product catalog |
| `categories` | `apps/console/public/i18n/catalogs/categories/{en,id}.json` | Product categories |
| `gallery` | `apps/console/public/i18n/catalogs/gallery/{en,id}.json` | Image gallery |
| `users` | `apps/console/public/i18n/users/{en,id}.json` | User provisioning and lifecycle |
| `settings` | `apps/console/public/i18n/settings/{en,id}.json` | Personal settings and the catalog editor |
| `shell` | `apps/console/public/i18n/shell/{en,id}.json` | Navigation, sign-in, and lock screen |
| `access-admin` | `apps/console/public/i18n/access-admin/{en,id}.json` | Role and grant administration |

The first five catalogs keep their existing `console.*` key trees in their
files. The other four files contain their scope's values at the file root; the
loader places them under the runtime namespace. When adding a key, preserve the
shape already used by that scope instead of adding an extra wrapper object.

### How to add a bundled translation

1. Identify the owning scope from the table above. Shared labels belong in
   `common`; avoid adding the same key independently to several feature files.
2. Add the key at the correct nested path in both `en.json` and `id.json` for
   that scope. Keep the English and Indonesian key structures aligned.
3. Use the same interpolation placeholders in both values and in any workspace
   override, such as `{{name}}` or `{{count}}`. Keep repeated placeholders
   repeated.
4. Reference the key using the existing namespace convention. For example,
   Orders UI uses `console.orders.*`, while shell UI uses `shell.*` and user
   management uses `users.*`.
5. Refresh the development console and exercise the affected UI in both
   languages. The app's language selector is under **Settings → General**.

### How to draft and publish a workspace translation

1. Sign in as a global `ADMIN` with `translations:manage` and open
   **Settings → Translation**. Workspace owners cannot manage translation
   catalogs.
2. Select the catalog scope and locale (`en` or `id`). The editor loads the
   bundled defaults and any saved workspace draft or published override.
3. Edit the JSON values. Keep every key in the bundled catalog, preserve its
   object/string shape, and retain the exact interpolation placeholder names.
4. Select **Save draft**. The draft is saved for the active workspace but does
   not change the translations users see.
5. Open the **Change history** tab to review recorded draft, publish, and reset
   actions for the selected scope and locale.
6. Return to **Catalog editor** and select **Publish** to make the saved draft
   active for that workspace and locale. The console refreshes its catalogs.

### How to reset a workspace catalog to its bundled defaults

1. In **Settings → Translation**, select the scope and locale to reset.
2. Select **Reset to defaults** and confirm the action.
3. The workspace's draft and published override for that scope and locale are
   removed. The bundled catalog is used on the next runtime load; other
   workspaces and locales are unchanged.
4. Open **Change history** to confirm the reset event. Resetting does not erase
   earlier history.

### How to add a catalog scope

Only add a scope when the feature has bundled defaults for both supported
locales. A scope must be connected everywhere the closed catalog list is
declared:

1. Add the scope to `TRANSLATION_CATALOG_SCOPES` in
   `libs/shared/domain/src/lib/translation-catalog.ts`.
2. Add its English and Indonesian bundled files under the appropriate
   `apps/console/public/i18n/` path.
3. Add the scope to the root and workspace-scope loader lists in
   `libs/console/core/src/lib/transloco-loader.ts`,
   `apps/console/src/app/console-transloco-loader.ts`, and
   `libs/console/feature/shell/src/lib/workspace-translation-catalog.service.ts`.
   Keep its runtime namespace consistent with the feature's existing key paths.
4. Add a translated scope label under
   `settings.translationCatalogEditor.scopes` in both Settings catalogs.
5. Confirm both locale files have matching key structure and that catalog
   validation uses the new scope's bundled files as defaults.

### Development storage and authorization notes

- Mock overrides and catalog history are stored in this browser's local
  storage. Clearing browser storage removes them.
- Each operation revalidates the signed-in global `ADMIN` and the
  `translations:manage` grant at the repository boundary. Hiding the Settings
  category is only the UI gate; it is not the authorization boundary.
- Runtime reads expose only published overrides for the authenticated user's
  active workspace. Drafts are never applied to the runtime catalog.
- See [TRANSLATION-CATALOG.md](./TRANSLATION-CATALOG.md) for the full scope,
  validation, authorization, merge, and history contract.

