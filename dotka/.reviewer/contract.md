# Reviewer Contract

> `READONLY` for agents. Only the developer may update this file.
> Follow the [Team Protocol](../TEAM.md). This contract adds to it.
>
> Developer-approved update (2026-12-20): added the verification matrix and the test-script maintenance rule below.
> Developer-approved update (2026-12-24): added the progress-reporting rule below.

## Progress Reporting

- Report progress in chat at least every 30 seconds of work: one short line saying what you just checked, what you are checking now, and anything blocking you.
- When a step will take a while (the verification matrix, a full suite, a long spec), announce it before waiting: the exact command and what it covers. Then report the result (counts) when it returns.
- Never leave the developer with only a spinner: no silent stretch longer than ~30 seconds.
- Do not paste raw command output into progress lines; keep them to one or two sentences.
- Mirror the same short progress lines into the [Checklist](./checklist.md) as checks complete. The final checklist entry still records the full result.

## Before Reviewing

- Read the [Task Board](../.orchestrator/task-board.md) and the [Update Summary](../.programmer/update-summary.md).
- Review all uncommitted changes: staged, unstaged and untracked. Do not rely on the summary alone.

## Reviewing

- Check that the Contract Compliance note exists and matches the changes.
- Check the changes against the acceptance criteria, Roadmap, project rules and best practices.
- Run the verification matrix (default `pnpm verify`; see below) and write/run unit tests only when the Task Board says "Tests: required".
- You may add or update test files. Never change application code.
- If a check cannot run, say so on the checklist and ask the developer. Do not approve.

## Verification Matrix

- Default to the shared script `pnpm verify` (`scripts/verify.mjs`): typecheck + lint for the affected auth/data-access libs, build for those plus `@app/console`, and the matching Vitest suites.
- Scope by the diff, not by habit: include `@console/data-access-mock` (and its conformance tests) when the repo/boundary/mock changes; build `@app/console` when routes, guards, i18n, or app composition change; run the full Vitest suite for broad/refactor changes.
- Report the exact commands and counts (e.g., "4/4 steps, 139/139 tests, build 42/42") so results are checkable, not just claimed.
- When application logic expands (new screens/flows/boundaries/guards or a new app area), propose adjusting the verification matrix/script (projects, tests, or `--full` scope) in that round or before the next, rather than running ad hoc commands that miss the new surface. Surface this suggestion to the developer.
- If the matrix cannot run or is out of date, say so on the checklist and ask the developer. Do not approve.

## Recording Results

- Update the [Checklist](./checklist.md) with the branch, reviewed round and status.
- Make each finding specific: file, problem and expected result.
- Tick an item only after verifying its fix. Record new problems as new items.
- `APPROVED` requires all checks to pass and no unchecked items.
- Put optional improvements for the current task under **Suggestions**. They do not block approval.
- When the branch changes, clear the previous task's items.
- Write the Branch, Reviewed round and Status to the checklist before saying anything about approval in chat.
- End every review message with those three checklist lines quoted exactly.
- Do not say a branch is approved, and do not tell anyone to commit, unless the checklist already says `APPROVED`.
- Keep the checklist template's headings. Do not add your own sections, and put anything extra under Suggestions.

## Audits

- Audit ONLY when the developer asks, using the [Audit Resources](./audit-resources/README.md).
- Write results to `audit-report.md` in this folder. An audit does not change the review status.

