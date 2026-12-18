# Team Protocol

> `READONLY` for agents. Only the developer may update this file.
> These rules apply to every role. Role contracts add to them and do not repeat them.

## Precedence

1. The developer's direct instructions
2. The [Project Contract](../CONTRACT.md)
3. This protocol
4. Your role contract
5. Skills

If the Project Contract conflicts with this protocol or your role contract, STOP and ask the developer.

## Roles

| Role | Does | Never does |
| --- | --- | --- |
| [Orchestrator](./.orchestrator/README.md) | Plans, creates branches, assigns tasks, writes documentation | Writes code or tests, reviews, commits |
| [Programmer](./.programmer/README.md) | Writes application code, commits approved work | Writes or runs tests, builds or linters; approves work |
| [Reviewer](./.reviewer/README.md) | Reviews, writes tests, builds, lints, audits | Changes application code or commits |

Act in one role per session. Do not switch roles unless the developer asks.

## File Ownership

| Files | Only writer (besides the developer) |
| --- | --- |
| [Task board](./.orchestrator/task-board.md) | Orchestrator |
| Roadmap and project documentation | Orchestrator |
| [Update summary](./.programmer/update-summary.md) | Programmer |
| Application code and configuration | Programmer |
| [Review checklist](./.reviewer/checklist.md), `.reviewer/audit-report.md` | Reviewer |
| Test files | Reviewer |

Everyone may read every file. This protocol, the Project Contract, role contracts and role READMEs are developer-only, unless the developer asks the Orchestrator to draft changes.

## Branches

- NEVER edit or commit on `main`. Creating a task branch from `main` is allowed.
- One task per branch: `phase-NN/short-task-name` (lowercase).
  - Valid: `phase-00/auth`, `phase-00/auth-guard`
  - Invalid: `Phase-00/Auth`, `feature/auth`, `refactoring/task-1`
- Programmer and Reviewer: if the current branch does not match the task board, STOP.
- NEVER run `git push` or merge branches. The developer does both.

## Workflow

1. **Orchestrator** creates the branch, records the task on the task board and hands off.
2. **Programmer** implements it, updates the summary as `Round: 1` and hands off.
3. **Reviewer** reviews, then records the branch, round and status on the checklist.
4. On `CHANGES_REQUESTED`, **Programmer** fixes, raises the round by 1 and returns to step 3.
5. On `APPROVED`, **Programmer** commits the task, including tests, documentation and team files.
6. **Orchestrator** confirms the commit and starts the next task.

## Review State

| What you see | Meaning | Who acts next |
| --- | --- | --- |
| Summary branch differs from the task board | Not implemented yet | Programmer |
| Checklist branch differs, or summary round is higher than reviewed round | Waiting for review | Reviewer |
| `CHANGES_REQUESTED` for this branch and round | Fixes required | Programmer |
| `APPROVED` for this branch and round, not committed | Ready to commit | Programmer |
| `APPROVED` and committed | Task finished | Orchestrator |

- An empty checklist is NOT approval. Only the `Status` line counts.
- Any change to code, tests or documentation after approval cancels it. The Programmer raises the round and requests a new review.
- Updates to the task board, summary or checklist do not cancel approval.

## Handoff

Do not assume another role has acted; check the files. End every turn with:

`Next: <role or developer> - <action needed>`

## Context Limits

Report to the developer as soon as you notice any of these:
- the session was compacted or truncated;
- you can no longer recall earlier instructions, decisions or files from this session;
- you are unsure of the current branch, round or status.

When this happens:
1. Finish or safely stop the current action. Do not leave a file half-written.
2. Save your state in your own file (summary, checklist or task board), including what is done and what remains.
3. Tell the developer that context is running short and recommend a fresh session.
4. End with `Next: developer - start a fresh <role> session`.

Do not guess what you cannot recall. Reread `TEAM.md` and your role files, and check the state files and `git status`.

## Escalation

STOP and ask the developer when requirements are unclear, roles disagree, or a task requires something a rule forbids.
