# Workspace Onboarding Guide — Development Mode

This workflow is planned for the Pre-Phase 10K Workspace Menu and is not
available in the current console yet. It describes how a platform `ADMIN` will
set up a new client and its first workspace `OWNER`. Production invitation
delivery will be documented separately; the steps below describe the mock
development flow.

### How a platform ADMIN creates a client workspace and invites its first OWNER

1. Sign in with a global `ADMIN` account and open **Workspaces**.
2. Select **Create workspace** and enter the client's workspace name and slug.
3. Enter the first OWNER's handle, display name, and email as part of the same
   setup form. Do not create the OWNER separately before the workspace; the
   system needs the new workspace ID to assign to that account.
4. Submit the setup. The system creates the workspace and its initial
   `PENDING_ACTIVATION` OWNER together. The workspace remains in setup-pending
   state and is not ready for normal use until the OWNER activates.
5. Copy the one-time activation code shown after creation and deliver it
   directly to the OWNER. The code is single-use and valid for 24 hours; only
   its hash is stored.
6. The OWNER opens the console's lock screen, chooses **Activate account**,
   enters their handle or email and the activation code, and enrolls a new
   six-digit PIN. See [How to activate a pending account](./AUTHENTICATION.md#how-to-activate-a-pending-account)
   for the full activation steps.
7. After successful activation, the workspace becomes ready and the OWNER can
   sign in and provision the client's other users.

If the initial code expires before activation, the platform `ADMIN` opens that
workspace in **Workspaces** and reissues the OWNER's activation code. The
workspace remains in setup-pending state until activation succeeds. Each ready
workspace must have at least one active OWNER.
