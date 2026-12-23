# Posisu Application Roadmap

This is the only current planning source of truth for the planned from-scratch flow refactor. The root [`CONTRACT.md`](../../CONTRACT.md) contains binding repository rules and the Auth-first gate. Former checklists are preserved under [`.archives/legacy-checklist/`](./.archives/legacy-checklist/); they do not define current scope, sequence, or completion. Former guides and flowcharts are under [`.archives/legacy-instructions/`](./.archives/legacy-instructions/) as behavioral history only.

## Important Notice

- Phase 00 checklist items are complete (developer merge confirmed 2026-12-24); the end-to-end Auth sign-off is the remaining exit step.
- MUST complete and review every Phase 00 checklist item and exit criterion before starting implementation or planning implementation of non-Auth flow. Former checklists are archived as historical context and MUST NOT be used to bypass this gate.
- MUST finish the Phase 00 backend checklist and obtain approval of its backend freeze gate before beginning frontend Auth flow implementation.
- MUST keep frontend features behind the provider-neutral contracts in [`docs/roadmap/00-Auth/CONTRACT.md`](./docs/roadmap/00-Auth/CONTRACT.md); Firebase/provider details belong behind the approved backend boundary.
- Existing application behavior may be inspected to understand migration impact, but it is not the specification for the from-scratch refactor.

## Execution rule

**Phase 00 — Auth is the only active phase. Do not implement or plan implementation work for later phases until every Phase 00 checklist item is complete and its exit criteria are reviewed.** Within Phase 00, finish and freeze backend/data contracts and backend adapters before starting frontend flow changes.

This gate applies to new work. It does not silently rewrite or remove existing application code. Existing flows are context to inspect during planning, not the specification for the refactor.

## Documents

- [Phase 00 — Auth](./00-Auth/PLAN.md): phase scope, backend-first and frontend checklists, decisions, and exit criteria.
- [Phase 00 Auth contracts](./00-Auth/CONTRACT.md): separate backend and frontend contract sections and their integration boundary.
- [Phase 00 frontend auth state machine](./00-Auth/FRONTEND-STATE-MACHINE.md): session/account states mapped to routes and UI states for the Phase 00 frontend tasks.
- [Phase 00 frontend auth screen definitions](./00-Auth/FRONTEND-SCREENS.md): per-screen specifications (routes, operations, outcomes, Material and shared-primitive mappings) for the Phase 00 frontend tasks.
- [Review and legacy POS skill](./review/README.md): findings and Posisu-specific development guidance moved from `docs/pos/`.
- [Archived former checklists](./.archives/legacy-checklist/README.md): preserved roadmap history only.

## Provisional later phases

These are placeholders for sequencing only. They are not active plans or permission to begin implementation. Create each phase as its own numbered folder and approve its scope after Phase 00 closes.

| Phase | Provisional focus |
| --- | --- |
| 01 | Workspace lifecycle, tenant boundary, and access administration beyond authentication foundations |
| 02 | Catalog resources: products, categories, images, and pricing policy |
| 03 | Order creation, assignment, cancellation, and cashier handoff |
| 04 | Payment, transaction, receipt, refund, and reconciliation lifecycle |
| 05 | Inventory and stock movement, if confirmed in product scope |
| 06 | Business sessions, cash drawer operations, and shift close, if confirmed |
| 07 | Reports, operational dashboards, and data export |
| 08 | Production rollout, Firebase operations, observability, backup, and recovery |

The ordering and scope above are provisional. Cross-cutting Firebase foundations may be designed earlier, but production integration must follow the backend contract and phase gates. Do not create or implement a later phase checklist until Phase 00 is complete.

## Updating the roadmap

- Keep the current implementation phase explicit in this index.
- Keep each phase plan in one `PLAN.md`; place its separate contracts or supporting references beside it only when needed.
- Never mark checklist items complete based only on documentation or agent verification. Follow the active project contract for required local checks and developer confirmation.
- Move superseded plans into `archive/` with a short explanation; do not delete planning history.
