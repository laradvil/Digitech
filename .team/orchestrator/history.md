# Task History

> Written by the Orchestrator. One line per finished task, newest first.

| Date | Branch | Summary | Commit |
| --- | --- | --- | --- |
| 2026-12-31 | `p1t7-owner-walkthrough-update` | P1T7 owner walkthrough passed (developer-confirmed, mock). Updated walkthrough checklist and roadmap/docs; kitchen-ticket gap noted for P4T1. | pending (docs branch) |
| 2026-12-31 | `p1t6-persist-mock-db` | P1T6 enabled mock DB persistence across reloads with safe corrupt-snapshot fallback and dev reset hook; merged to dev/v2 by Orchestrator. | `6fbee84` |
| 2026-12-31 | `p1t5-live-orders-pagination` | P1T5 made orders live in mock mode (revision-based refresh) and replaced paginator with Load more accumulation; merged to dev/v2 by Orchestrator. | `6df63ac` |
| 2026-12-31 | `p1t4-order-stock-receipt-fixes` | P1T4 reduced mock stock on payment (dedupe-safe), used workspace store name on receipts, and showed local-time receipt issued row; merged to dev/v2 by Orchestrator. | `132a919` |
| 2026-12-31 | `p1t3-lock-screen-switch-user` | P1T3 added lock-screen switch-user (tablet known users) and cart/session rules (persisted draft cart cleared on user change); merged to dev/v2 by Orchestrator. | `495a501` |
| 2026-12-31 | `p1t2-password-auth-ui` | P1T2 finalized password UX for sign-in/activation/lock screens with accessible show/hide password toggles; merged to dev/v2 by Orchestrator. | `212da85` |
| 2026-12-31 | `p1t1-password-auth-contract` | P1T1 replaced PIN auth with password-based contract (domain/repos/mock/seeds/QA + compile-safe console consumers/i18n); dev-approved existing-spec rename (standing rule recorded); merged to dev/v2 by Orchestrator. | `a8067d9` |
| 2026-12-31 | `p0t7-console-ci-baseline` | P0T7 added console-scoped GitHub Actions CI (lint/typecheck/test/build) for console + dependencies; merged to dev/v2 by Orchestrator per developer instruction. | `51c4df3` |
| 2026-12-31 | `p0t6-clean-functions-lib` | P0T6 removed stale tracked `functions/lib` generated output and added `functions/.gitignore` (main has canonical functions/src); merged to dev/v2 by Orchestrator per developer instruction. | `addb919` |
| 2026-12-31 | `p0t5-reduce-console-bundle` | P0T5 reduced console production initial bundle below budget (1.40 MB -> 807.53 kB) via console-scope lazy/data-provider split and narrow imports; merged to dev/v2 by Orchestrator per developer instruction. | `a5e14b9` |
| 2026-12-31 | `p0t4-hide-zero-tax-save-rate` | P0T4 persisted order/receipt taxRatePercent (default 0) and hid zero-tax UI lines in console orders flows; explicit dev exception for minimal spec type-alignment; merged to dev/v2 by Orchestrator per developer instruction. | `969d35d` |
| 2026-12-31 | `p0t3-fix-product-timestamp-defaults` | P0T3 fixed product schema timestamp defaults to runtime factory defaults (ISO UTC no-ms) in console domain; scoped checks passed; merged to dev/v2 by Orchestrator per developer instruction. | `afa3b79` |
| 2026-12-31 | `p0t1-console-test-baseline` | P0T1 console test baseline: removed excluded popover/landing deps from console/test config, added provideConsoleData mock switch + test shim exception, console-scoped checks green; merged to dev/v2 by Orchestrator per developer instruction. | `9497645` |
