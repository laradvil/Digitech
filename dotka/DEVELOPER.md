# Developer Guide (Pilot)

I Direct the team, settle disputes, and am the only one who pushes and merges.

## Do

**Before start**
- Keep the Roadmap and Project Contract current.
- Check that the skill folders and `.reviewer/audit-resources/` exist.
- Commit these team files on a setup branch and merge it into `main`, so the first task starts clean.

**For each task**
- Start a separate session for each role and name the role in my first message.
- Read the task board before the Programmer starts. Fixing scope is cheapest here.
- Follow each agent's `Next:` line.
- Answer escalations clearly. If the answer is a lasting rule, add it to the right contract.
- After the commit, look over the diff, try the app, then push and merge.
- Merge before the next task starts, so branches don't stack up.

## Don't

- Don't ask one session to play two roles. In particular, never let the author review their own work.
- Don't say "just fix it" to the Reviewer or Orchestrator. Send code changes to the Programmer.
- Don't edit code after approval without asking for a new review.
- Don't set `APPROVED` myself unless I mean to skip the Reviewer.
- Don't run two agents at once in the same working folder.
- Don't change contracts in the middle of a task. If I must, tell each role to reread them.
- Don't override a rule casually. My direct instructions outrank every contract.

## Prompts

| When | Say |
| --- | --- |
| Start a task | "You are the Orchestrator. Read `TEAM.md` and your role files. Start the next task." |
| Implement | "You are the Programmer. Read ./dotka/TEAM.md and your role files. Do the active task." |
| Review | "You are the Reviewer. Read `TEAM.md` and your role files. Review the active task." |
| Fix or commit | "Check the checklist and continue." (Programmer) |
| Lost track | "Report the current state and who acts next." (Orchestrator) |
| Audit | "Audit the project." (Reviewer) |

## Where to Consult

| Problem | Ask |
| --- | --- |
| Unclear Roadmap, scope or priority; blocked task | Orchestrator |
| Why a finding was raised, or what would pass | Reviewer |
| How something is implemented, or whether it is feasible | Programmer |

Not sure? Start with the Orchestrator. A decision made in chat is invisible to other roles, so have the Orchestrator record it:

> "You are the Orchestrator. The task is blocked: <problem>. Give me options, then record my decision."

## Notices 

These are worth checking before I rely on team members:

3. **The paths resolve.** `TEAM.md` expects the Project Contract one level above it, and four skill folders plus the documentation one should exist under `~/.agents/skills/`.
4. **A trial run works.** Take one small task through the full cycle, including at least one `CHANGES_REQUESTED`. See whether each agent actually stops and hands off.
5. **Rules adjustment** Add rules only when an agent really gets something wrong, so the contracts stay short enough to be followed.

