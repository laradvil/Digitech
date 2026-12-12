# Authentication Guide — Development Mode

This guide covers the local Project Posisu console's mock authentication flow. It is for developers and reviewers exercising sign-in, account activation, PIN reset, and lock-screen behavior.

It does not describe production authentication. Production identity and account provisioning will be documented separately. Do not use the development credentials below in a production environment.

Authentication policy and security requirements are defined in [CONTRACT.md](../CONTRACT.md). The current implementation roadmap is in the [development checklist](../checklist/README.md).
Mermaid diagrams for the complete development authentication flows are in the [authentication flowcharts](../flowcharts/README.md).

## Start the development console

Run the console with the repository's development target:

```sh
pnpm nx serve @app/console
```

The first console session starts signed out at `/signin`. A locked active session uses `/signin:lock`; the shell is not mounted beneath that route. With the default `persistUser` option, reload restores the remembered mock user's previous lock state: an unlocked session stays unlocked, while a session explicitly locked by the user or inactivity timeout stays locked. The stored user ID and lock state contain no PIN or PIN hash. Existing ID-only storage is treated as unlocked.

The inactivity window is not persisted. Each browser reload starts a fresh timeout window when the terminal shell is created, so time spent with the page closed does not cause an immediate lock.

The console's mock database is configured without persistence by default. Users provisioned during a local run may need to be created again after a page reload.

## Development accounts

Use these seeded accounts for local verification. Enter either the handle or email with the listed PIN on the sign-in screen.

| Workspace   | State              | Role        | Handle           | Email                           | Dev PIN                                       |
| ----------- | ------------------ | ----------- | ---------------- | ------------------------------- | --------------------------------------------- |
| Default     | Active             | ADMIN       | `archivistprime` | `archivistprime.6767@gmail.com` | `000000`                                      |
| Default     | Active             | OWNER       | `watchmankeeper` | `watchmankeeper.6767@gmail.com` | `111111`                                      |
| Default     | Active             | CASHIER     | `pulse-judge`    | `pulsejudge.6767@gmail.com`     | `123456`                                      |
| Default     | Active             | CASHIER     | `half-crab`      | `halfcrab.6767@gmail.com`       | `222222`                                      |
| Default     | Pending activation | CASHIER     | `neon-rookie`    | `neonrookie.6767@gmail.com`     | No PIN yet; use activation code `ACTIVATE24`  |
| Default     | Suspended          | CASHIER     | `paused-shift`   | `pausedshift.6767@gmail.com`    | `333333` (sign-in is blocked while suspended) |
| Harbor Cafe | Active             | OWNER       | `harbor-owner`   | —                               | `444444`                                      |
| Harbor Cafe | Active             | CASHIER     | `harbor-cashier` | —                               | `555555`                                      |
| Harbor Cafe | Active             | Custom role | `harbor-manager` | —                               | `666666`                                      |

The pending fixture's activation code expires at the end of 2027-12-31 UTC. It can be consumed once. To repeat activation testing after consuming it, provision a new pending user from the Users page or restore the mock seed.

The development `/signin` route also provides a **Development QA accounts** menu
for the active fixtures above. Selecting one fills the normal sign-in fields;
PIN verification and cooldown rules still apply. The buttons and seeded PINs
are excluded from production builds.

## How to sign in

1. Open the console. If a workspace is already open, use the shell's lock control, then choose **Sign out `<user>`** before signing in as another user.
2. Enter an active user's handle or email.
3. Enter that user's exact six-digit numeric PIN.
4. Select **Login** or press Enter.
5. The console resolves the user's workspace and sends them to the first route they can access: Orders, Products, or Settings.

Global `ADMIN` users use the seeded default workspace (`ws-default`). Other users use their assigned workspace. Pending and suspended users cannot sign in. Failed sign-in messages are generic so they do not reveal whether an account exists or is active.

## How to activate a pending account

An authorized `ADMIN` or `OWNER` first provisions the account and gives its one-time activation code to the user.

1. On the sign-in screen, choose **Activate account**.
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

This reset flow also applies to an active account whose user has forgotten their PIN. There is no self-service PIN recovery form on the sign-in screen.

## How to reissue or revoke an activation code

For a pending user, an authorized administrator can use **Reissue Code** to generate a new 24-hour code. Reissuing invalidates all previous unused codes; copy and deliver the newly revealed code.

To invalidate codes without immediately issuing a replacement, open the user's actions menu and choose **Revoke activation code**, then confirm. The user cannot activate until an administrator reissues a code.

## How to unlock a locked session

An in-session lock opens `/signin:lock` and keeps the signed-in user and workspace active. Enter that same user's six-digit PIN and select **Return to register** or press Enter. The sign-in screen does not offer account switching.

Manual locking is available from the shell's lock control. Inactivity locking uses the current user's configured timeout. Both lock states survive reload and remain locked until the same user reauthenticates. Reloading an unlocked session resets the inactivity timer to a full window. The inactivity timer does not lock a signed-out console.

## How to leave a terminal signed out

On `/signin:lock`, select **Sign out `<user>`**. Signing out does not require the user's PIN. This is useful when handing an unattended terminal to another person.

If an unsaved New Order draft is open, the route's discard confirmation runs first. Confirming the discard signs out and clears the current draft; canceling the confirmation keeps the user signed in and the session locked. After sign-out, the next user must sign in with their own identifier and PIN.

The shell account-menu **Sign out** action currently clears the session before the route's discard confirmation. If you choose **Keep draft**, navigation is canceled but the session is already signed out, and the current terminal route remains open. The single sign-in screen is rendered only at `/signin` or `/signin:lock`. See the [sign-out flowchart](../flowcharts/sign-out.md) for both paths.

## PIN cooldown and account status

- Five consecutive incorrect PIN attempts trigger a five-minute cooldown. This does not permanently suspend the account.
- During cooldown, wait five minutes before trying again. A successful PIN sign-in clears the failed-attempt count.
- A `SUSPENDED` account cannot sign in or unlock a session. An authorized administrator can reactivate it from **Users**. Reactivation returns it to `ACTIVE` when it has a PIN, or to `PENDING_ACTIVATION` when it does not.
- Account lifecycle and role changes are recorded in the workspace audit history on the Users page.

## Development flow quick reference

| Task                    | Where to start                                    | Result                                                      |
| ----------------------- | ------------------------------------------------- | ----------------------------------------------------------- |
| Sign in                 | `/signin`                                         | PIN-authenticated session in the user's workspace           |
| Activate a new user     | `/signin` → **Activate account**                  | PIN enrollment and active session                           |
| Create a user           | **Users** → **Create User**                       | Pending account and one-time activation code                |
| Reset a forgotten PIN   | **Users** → user actions → **Initiate PIN reset** | Pending account and replacement activation code             |
| Resume a locked session | `/signin:lock`                                    | Same user and workspace resumed with PIN                    |
| Switch users            | **Sign out `<user>`**, then sign in               | Previous session ends before the next user's session begins |
