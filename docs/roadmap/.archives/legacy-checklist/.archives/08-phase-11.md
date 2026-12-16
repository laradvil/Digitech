## Checklist: Phase 11 — Workspace-Owned Data Isolation Remediation (P0)

Code review found that product and category records carry `workspaceId`, but
several mock collection reads and mutations do not enforce it. Close this
contract gap before adding more workspace-scoped reports or analytics.

- [x] Require and validate `workspaceId` on persisted tenant records: Products, Categories, workspace Users, Roles, Grants, UserRoleAssignments, Images, ImageTags, Transactions, TransactionHistories, Orders, and POS Icons. Keep global ADMIN identities global and bind legacy default-workspace data to `ws-default`.
- [x] Scope all collection list, lookup/by-ID, stats, orderable-product/category, duplicate-name, and relationship checks to the actor's active workspace. Scope every create/update/patch/delete target likewise; global ADMIN data operations must use the selected workspace.
- [x] Reject cross-workspace references, including Product → Category, Image → ImageTag, Order → Product, Transaction/TransactionHistory → Order/Payment, and User → Role/Grant assignment.
- [x] Add Harbor fixtures for every applicable entity family and verify both allowed same-workspace operations and denied cross-workspace reads/writes at repository boundaries.

**Depends on:** Phase 10A–10D contracts and workspace fixtures. Complete this
remediation before Phase 12 or Phase 13; Phase 10K remains the developer-owned
cross-workspace regression and exit pass.

**Exit criteria:** every listed tenant entity and reference is isolated by
`workspaceId` at schema, seed/migration, query, and mutation boundaries; global
ADMIN access follows only the selected active workspace.
