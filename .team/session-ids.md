# Session IDs

| Role | Job | Session ID |
| --- | --- | --- |
| Orchestrator | Plans tasks/branches/docs; coordinates workflow; no code/tests/review/commits | `ses_d37d28d1affeoCWweWV7N8EF5u` |
| Programmer | Writes application code; commits approved work | `ses_d37d19598ffeGpePsjvsx4Ugxt` |
| Reviewer | Reviews changes; runs permitted verification; writes/runs unit tests only when enabled; no app code/commits | `ses_d37d13c97ffeeRxfzCcseyiQNk` |

## Team Ping & Handoff Rule (developer instruction)

This section is a direct developer instruction. All roles must follow it together with `.team/TEAM.md` (where they do not conflict; when in doubt, follow the developer's direct instruction and this section).

### Goal
- Keep the task loop moving automatically: **Orchestrator -> Programmer -> Reviewer -> (Programmer fix loop) -> Programmer commit -> Orchestrator**.
- The loop keeps going **unless all roles are waiting for developer confirmation/decision** (e.g. unclear requirement, conflict, blocked rule, or developer try-out/push/merge confirmation).

### 1) Ping the next role (required)
When you finish your turn and the next actor is **Programmer** or **Reviewer**, you must ping them via the OpenCode session API so they can start immediately.

- Tool (Code Mode): `tools.opencode.session.prompt({ sessionID: "<target sessionID from table above>", text: "<handoff message>", queue: false })`
- Use `queue: false` for an immediate handoff. Use `queue: true` only if you know the target is still busy and want it queued.
- The message must be short and actionable. Include: role you are addressing, branch, round/status, what to do now, and the exact state files to read first (`.team/TEAM.md`, role README/contract, `.team/PROJECT.md`, task board/summary/checklist as relevant).
- After sending the ping, end your turn with the normal handoff line: `Next: <role> - <action needed>`.

### 2) Immediate follow-up (required)
When **Programmer** or **Reviewer** receives a ping/handoff message from another team role, they must start the follow-up **immediately** (no waiting, no acknowledgement-only reply), unless the developer interrupts with a direct instruction.

### 3) Handoff routing (strict)
- **Programmer and Reviewer may hand off only to Orchestrator, Programmer, or Reviewer** (never directly to the developer).
- Their only route to the developer is **through the Orchestrator**, unless the developer gives them a direct instruction.
- **Orchestrator** is the only role that hands off to the developer for confirmations/decisions (try-out, push/merge confirmation, blocked/unclear items, escalations).

### 4) Role-specific routing
- **Orchestrator**: after registering/updating a task on the task board and the next role is Programmer/Reviewer, ping that role immediately. Design the task board carefully (clear goal/scope/acceptance/out-of-scope/branch/unit-test flag) so the loop does not break.
- **Programmer**: after implementation/fixes/commit, update `.team/programmer/update-summary.md` first, then ping the next role (Reviewer for review, or Orchestrator when the task is committed and waiting for developer merge/try-out confirmation). Do not ping/handoff to developer.
- **Reviewer**: after review, update `.team/reviewer/checklist.md` first, then ping the next role (Programmer for changes/commit, or Orchestrator for escalation/developer-needed confirmation). Do not ping/handoff to developer.

### 5) When to stop and wait for developer
Only stop the loop when developer action/decision is required. In that case, the Orchestrator reports status clearly and ends with `Next: developer - <action needed>`. Programmer/Reviewer must not end with `Next: developer ...`; they hand off to Orchestrator instead.
