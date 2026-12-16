# Workspace Onboarding Guide — Development Mode

This workflow describes how a platform `ADMIN` sets up a new client and its
first workspace `OWNER` in mock development mode. Production invitation
delivery will be documented separately.

### How a platform ADMIN creates a client workspace and invites its first OWNER

1. Sign in with a global `ADMIN` account and open **Workspaces**.
2. Select **Create workspace** and enter the client's workspace name and slug.
3. Enter the first OWNER's handle, display name, and email as part of the same
   setup form. Do not create the OWNER separately before the workspace; the
   system needs the new workspace ID to assign to that account.
4. Submit the setup. The system creates the workspace and its initial
   `PENDING_ACTIVATION` OWNER together. The workspace remains labeled
   `SETUP_PENDING` and its OWNER cannot sign in until activation succeeds.
5. Copy the one-time activation code shown after creation and deliver it
   directly to the OWNER. The code is single-use and valid for 24 hours; only
   its hash is stored.
6. The OWNER opens the console's lock screen, chooses **Activate account**,
   enters their handle or email and the activation code, and enrolls a new
   six-digit PIN. See [How to activate a pending account](./AUTHENTICATION.md#how-to-activate-a-pending-account)
   for the full activation steps.
7. Successful activation enrolls the OWNER's PIN, signs them in, and changes
   the workspace to `READY`. The OWNER can then provision the client's other
   users.

If the initial code expires before activation, the platform `ADMIN` opens that
workspace in **Workspaces** and reissues the OWNER's activation code. The
workspace remains in setup-pending state until activation succeeds. Each ready
workspace must have at least one active OWNER.

### Harbor isolation fixture

The mock seed includes a second ready workspace, **Harbor Cafe** (`ws-harbor`),
with an active owner, cashier, and custom `Harbor Manager` role. Its catalog,
orders, roles, and grants are scoped separately from the default workspace.
The Harbor English shell catalog also overrides the Orders navigation label.
Switch to Harbor Cafe from the Workspaces page to see the scoped terminal data
and workspace catalog.

For local verification, the seeded PINs are `444444` for `harbor-owner`,
`555555` for `harbor-cashier`, and `666666` for `harbor-manager`. The seeded
order belongs to `harbor-cashier`.
