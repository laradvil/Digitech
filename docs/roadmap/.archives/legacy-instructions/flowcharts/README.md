# Development Authentication Flowcharts

> **Legacy diagrams.** These diagrams describe the previous mock implementation. They are retained for migration context and are not current flow specifications. The new Auth flow will be documented under Phase 00 after its contracts are approved.

These diagrams describe the current mock authentication and account-management flows in development mode. They are implementation documentation, not production identity-provider guidance.

Authentication rules live in [`../CONTRACT.md`](../CONTRACT.md). Step-by-step authentication instructions and seeded credentials are in [`../guides/AUTHENTICATION.md`](../guides/AUTHENTICATION.md).

## Flows

- [PIN sign-in](./sign-in.md)
- [Pending-account activation](./account-activation.md)
- [User provisioning](./user-provisioning.md)
- [PIN reset](./pin-reset.md)
- [Session lock, unlock, and refresh](./session-lock-unlock-and-refresh.md)
- [Sign-out](./sign-out.md)
- [PIN failures and cooldown](./pin-cooldown.md)
- [Activation-code reissue and revocation](./activation-code-maintenance.md)
- [Suspension and reactivation](./suspension-reactivation.md)
- [Role and grant changes](./role-grant-change.md)
