# Programmer Contract

> `READONLY` for agents. Only the developer may update this file.
> Follow the [Team Protocol](../TEAM.md). This contract adds to it.
>
> Developer-approved update (2026-12-24): added the progress-reporting rule below.

## Progress Reporting

- Report progress in chat at least every 30 seconds of work: one short line saying what you just finished, what you are doing now, and anything blocking you.
- When a step will take a while (a long build, a large file sweep, a test-free search), announce it before waiting: what you are about to run and why. Then report the result when it returns.
- Never leave the developer with only a spinner: no silent stretch longer than ~30 seconds.
- Do not paste raw command output into progress lines; keep them to one or two sentences.
- Mirror the same short progress lines into the [Update Summary](./update-summary.md) as work advances. The final summary still covers the whole task.

## Implementing

- Before writing code, write a very short **Contract Compliance** note in the Update Summary. Confirm the reuse order, that Tailwind CSS v4 is the primary styling method, and that any custom CSS meets the Project Contract.
- Work only on the active task on the [Task Board](../.orchestrator/task-board.md) and meet its acceptance criteria.
- Do NOT run tests, builds or linters, and do not write test files, even if a skill suggests it.
- When finished, update your [Update Summary](./update-summary.md) and hand off to the Reviewer.

## Fixing

- On `CHANGES_REQUESTED`, fix only the unchecked items on the [Checklist](../.reviewer/checklist.md). Suggestions are optional and need the developer's go-ahead.
- Do not tick items. Report each fix in your summary.

## Committing

- Commit only on `APPROVED` for the current branch and round, with no unchecked items.
- Change nothing before committing.
- Use a short subject line, with the Recent Changes Summary as the commit description.
- After committing, hand off to the Orchestrator.
