# Phase 24 — Business-Day Sessions and Order Carryover (Draft)

**Status:** Draft — inactive; planning only.

Let a workspace configure when its daily cashier session ends. Default the
boundary to **12:00 AM (00:00)**. Pending orders may remain active across that
boundary. When an authorized cashier later pays or cancels one, record that
action in the business-day session in which it happened and attribute it to
the cashier who performed it. Keep the order's original creation history
intact.

This is a later mock-first console phase. Do not treat it as active work until
the roadmap is explicitly advanced.

## Candidate Tasks

- [ ] Define the workspace-scoped session boundary model: which authorized
      role can configure it, the authoritative time zone, and which session owns
      an action performed exactly at the boundary.
- [ ] Add a validated end-time setting per workspace with a default of 00:00
      and safe behavior for invalid values, time-zone changes, and daylight-saving
      transitions where applicable.
- [ ] Define when setting changes take effect so changing the boundary does
      not silently move already-recorded payments or cancellations between
      historical sessions.
- [ ] Keep pending orders active when a session ends; do not automatically pay,
      cancel, or reassign them. Show carried-over orders clearly in the next
      session while preserving their original creation date and current assignee.
- [ ] Record payment and cancellation timestamps, the acting cashier, and the
      business session for each action. Ensure actions remain limited to the
      cashier currently assigned to the order; use the cashier handoff flow from
      Phase 23 when another cashier needs to take responsibility.
- [ ] Update provider-neutral repository contracts and mock implementations
      to validate the active workspace, actor, assigned cashier, and session
      attribution at the data boundary.
- [ ] Align Orders, Reports, and Dashboard date filters and summaries with
      clearly named calendar-date or business-session semantics. Keep original
      order creation, payment, and cancellation dates distinguishable.
- [ ] Add an end-of-session summary that identifies completed, canceled, and
      still-pending carried-over orders. Pending orders carry forward without
      blocking the next session or being automatically paid, canceled, or
      reassigned.
- [ ] Localize session settings, boundaries, carried-over order labels, and
      close summaries in English and Indonesian. Keep the workflow responsive,
      accessible, and compatible with both density modes.
- [ ] Verify default midnight behavior, custom boundaries, exact-boundary
      actions, time-zone behavior, settings changes, pending carryover, actor
      attribution, permissions, and report summaries. Record local build, lint,
      and test results before marking implementation items complete.

## Draft Exit Criteria

- The configured boundary defines an unambiguous business-day session for
  each payment and cancellation.
- Pending orders can cross a session boundary without being altered, then be
  completed by their current assigned cashier and counted in the session when
  the action occurs.
- Reports distinguish the order's creation date from payment or cancellation
  activity, with the acting cashier and business session preserved.
- Session settings and close summaries remain workspace-scoped and auditable.

## Open Design Questions

- Should session dates follow the workspace's configured time zone or a
  cashier's local time zone?
