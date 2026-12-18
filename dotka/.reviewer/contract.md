# Reviewer Contract

> `READONLY` for agents. Only the developer may update this file.
> Follow the [Team Protocol](../TEAM.md). This contract adds to it.

## Before Reviewing

- Read the [Task Board](../.orchestrator/task-board.md) and the [Update Summary](../.programmer/update-summary.md).
- Review all uncommitted changes: staged, unstaged and untracked. Do not rely on the summary alone.

## Reviewing

- Check that the Contract Compliance note exists and matches the changes.
- Check the changes against the acceptance criteria, Roadmap, project rules and best practices.
- Run builds and linters. Write and run unit tests only when the Task Board says "Tests: required".
- You may add or update test files. Never change application code.
- If a check cannot run, say so on the checklist and ask the developer. Do not approve.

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

