# Checklist: Phase 5 - Mock Authentication and Role Restrictions

This phase records the shipped mock role baseline. Phase 10 replaces its static role-to-capability map with dynamic resource/action access management.

- [x] Define a static, typed role-to-capability policy for `CASHIER`, `ADMIN`, and `OWNER`
- [x] Keep persisted authorization to the `User.role` enum for this baseline; migrate to dynamic role assignments in Phase 10
- [x] Add `RoleAccessService` and the `*posAccessFor` capability directive
- [x] Use the shared capability policy in route guards, shell navigation, feature controls, and mock repository authorization
- [x] Add route guards for terminal routes
- [x] Allow `CASHIER`, `ADMIN`, and `OWNER` users to access `/terminal/orders`; only cashiers can write
- [x] Limit cashier date filtering to Today while preserving all filters for admins and owners
- [x] Restrict each cashier's Orders reads and mutations to orders assigned to that cashier; enforce ownership in list, stats, filters, single-item, and bulk operations
- [x] Confirm the OWNER read-only restriction applies to Orders only; catalog and image management remain writable
- [x] Grant `ADMIN` read-only Orders/reporting access with all filters; keep order mutations cashier-only
- [x] Restrict `Products` and `Product Categories` to `ADMIN`/`OWNER`, or another approved management role
- [x] Separate image asset read/resolution from image management: all roles may read feature-used assets, while only `ADMIN`/`OWNER` may manage the gallery or mutate assets
- [x] Allow `CASHIER`, `ADMIN`, and `OWNER` users to access Settings
- [x] Keep personal appearance/localization preferences available to every role; reserve future workspace-wide settings for `ADMIN`/`OWNER`
- [x] Keep `orders.write`, `catalog.manage`, and `images.manage` bundled for now because no roles need different mutation privileges; revisit if the role policy diverges
- [x] Hide inaccessible shell navigation items instead of displaying routes that immediately reject
- [x] Add mock sign-in/sign-out UI or a lock-screen user switch integrated with `AuthRepo`
- [x] Make mock sign-in resolve the current user through `MOCK_DB` and persist the same user contract used by repositories
- [x] Re-read the actor and enforce capability checks inside mock collection/repository methods; do not trust the calling component
- [x] Enforce order, catalog, and image capabilities inside mock mutations
- [x] Pause protected Orders resources while signed out and expose safe stats during resource errors
- [x] Add policy, directive, route, and repository tests for capabilities, admin/owner read-only Orders access, and cashier Today-only date filtering
- [x] Replace lock-screen placeholder unlock behavior with the mock authentication flow
- [x] Add guard and mock-backend tests for guest, cashier, admin, and owner sessions

**Role baseline:**

This is the current mock baseline. Phase 10 will seed equivalent initial grants and decide which rules are workspace-configurable versus invariant.

| Capability                    | CASHIER                   | ADMIN                       | OWNER                       |
| ----------------------------- | ------------------------- | --------------------------- | --------------------------- |
| Access Orders                 | Yes; Today, assigned only | Yes; read-only, all filters | Yes; read-only, all filters |
| Create, Pay, or Cancel Orders | Yes; assigned orders only | No                          | No                          |
| Read feature-used images      | Yes                       | Yes                         | Yes                         |
| Manage image gallery          | No                        | Yes                         | Yes                         |
| Manage Products               | No                        | Yes                         | Yes                         |
| Manage Categories             | No                        | Yes                         | Yes                         |
| Access Settings               | Yes                       | Yes                         | Yes                         |
| Sign Out / Switch Mock User   | Yes                       | Yes                         | Yes                         |

Cashier ownership and image-read requirements above are enforced by the mock repositories and covered by focused tests.

**Exit criteria:** route and repository permissions reject unauthorized roles; cashiers can read and mutate only their assigned Orders and are restricted to Today; owners and admins can access and filter Orders read-only; only cashiers can create, pay, or cancel their assigned orders; and mock authentication can be exercised without trusting UI state.
