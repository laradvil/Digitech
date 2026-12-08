# Checklist: Phase 14 — Optional UX, Documentation, and Extended Hardening (P3)

Lower-priority development ergonomics and polish for the shipped [Phase 10](./archives/07-phase-10.md) and
new reporting/dashboard workflows. These tasks follow the P0 isolation repair,
P1 reports, and P2 dashboard work unless explicitly reprioritized.

- [ ] Sync [PRODUCT.md](./PRODUCT.md) with active routes (`/terminal/orders/new`, `/terminal/image-gallery`, `/terminal/users`, `/terminal/workspaces`), instruction and guide links, workspace-scoped dynamic authorization architecture, and the five Settings categories (updated; awaiting local verification)
- [x] Add multi-workspace selection and workspace management UI — delivered on `/terminal/workspaces` under Pre-Phase 10K
- [ ] Add an explicitly dev/config-gated quick-switch or seeded-PIN helper on `/lock` for local QA ergonomics without weakening non-dev/production authentication (implemented with a production config replacement; awaiting local build, lint, and test results)
- [ ] Verify the existing New Order **Keep draft / Discard draft** confirmation covers sign-out from an abandoned lock screen; it is already reached through the route leave guard, while durable per-user recovery remains an option if the prompt is insufficient (Phase 10K local verification remains open)
- [ ] Enhance `Settings -> Access` with audit log filtering, JSON/CSV audit export, role cloning, and a pre-save grant-diff preview for destructive permission changes
- [ ] Enhance `Users` onboarding with bulk user provisioning/import and QR-code activation-link rendering for cashier handhelds/tablets
- [ ] Enhance `Settings -> Translation` with side-by-side `en`/`id` diffing, missing-key coverage checks, and JSON override import/export
- [ ] Consolidate and close any remaining unchecked verification items from Phases 7, 8, and 9B in the shared E2E console suite

**Exit criteria:** documentation reflects shipped behavior, dev-only helpers
are isolated from production paths, and selected workspace/audit/translation/E2E
polish items are resolved.
