# Phase 23 — Cashier Order Handoff (Draft)

**Status:** Draft — inactive; planning only.

Give every cashier a way to hand their active pending orders to another cashier
when they need to leave unexpectedly. The receiving cashier should be able to
continue the work and finish those orders without weakening workspace or
cashier access boundaries.

This is a later mock-first console phase. Do not treat it as active work until
the roadmap is explicitly advanced.

## Candidate Tasks

- [ ] Define the handoff flow for transferring all pending orders assigned to
      the current cashier to an eligible cashier in the same active workspace.
- [ ] Require the sender to review the receiving cashier and orders before
      confirming the handoff; clearly report success and failure.
- [ ] Add a provider-neutral repository operation that revalidates the actor,
      active workspace, recipient eligibility, and pending order assignments at
      the data boundary.
- [ ] Apply each handoff atomically so the recipient gains operational access
      and the sender loses it, or no order changes if any part of the handoff
      fails.
- [ ] Preserve an audit trail of who handed off which orders, to whom, and
      when. Resolve how the current assignee is represented separately from the
      original cashier attribution used by reports and receipts.
- [ ] Keep the flow localized in English and Indonesian, accessible, and
      usable across mobile, tablet, and desktop layouts and both density modes.
- [ ] Verify authorized and denied handoffs, workspace isolation, atomic
      failure behavior, order visibility and payment rights before and after the
      handoff, and report attribution. Record local build, lint, and test results
      before marking implementation items complete.

## Draft Exit Criteria

- A cashier can securely pass their active pending orders to an eligible
  coworker when they need to leave, and that coworker can continue and finish
  the orders.
- The handoff leaves a reliable audit trail and preserves workspace
  isolation, cashier permissions, and meaningful cashier reporting.
