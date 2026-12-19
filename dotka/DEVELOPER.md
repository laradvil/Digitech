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
| Start a task | "You are the Orchestrator. Read ./dotka/TEAM.md and your role files. Start the next task." |
| Implement | "You are the Programmer. Read ./dotka/TEAM.md and your role files. Do the active task." |
| Review | "You are the Reviewer. Read ./dotka/TEAM.md and your role files. Review the active task." |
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


## New Task

• For the non-production TOTP setup, put non-secret project configuration in the repository:

  • Firebase project aliases and deploy targets: .firebaserc
  • Emulator settings: firebase.json
  • Client Firebase config: environment/config files under the app that will use it
  • Setup steps and required Identity Platform settings: a short docs/roadmap/00-Auth/ guide

Keep secrets such as service-account credentials and the bootstrap operator secret out of
Git. Store them in Google Secret Manager or your local untracked environment, and tell me
the non-production Firebase project ID so the task can target the right project.

### 1. Create the Firebase project

In the Firebase console (https://console.firebase.google.com/), choose Add project and create a dedicated development project. A project ID such as posisu-dev-auth is a reasonable choice if it’s available. Record the project ID—that’s the value the CLI needs.

Projects contain their registered apps and Firebase services. Firebase project overview (https://firebase.google.com/docs/projects/learn-more)

### 2. Enable Authentication and TOTP

In the new project’s Authentication settings:

1. Enable Email/Password sign-in.
2. Upgrade Firebase Authentication to Identity Platform if prompted.
3. Enable TOTP MFA for the project.

Firebase’s TOTP setup requires Identity Platform; Google documents enabling TOTP through the Admin SDK or project configuration API. TOTP MFA setup (https://firebase.google.com/docs/auth/web/totp-mfa)

### 3. Connect the repo to the project

From the repository root, run:

`firebase login`
`firebase use --add`

Select the new project and give it the alias dev. This writes the alias to .firebaserc. Firebase CLI supports sharing aliases through that file; the alias is just a project reference, not a credential. Firebase CLI project aliases (https://firebase.google.com/docs/cli#manage-project-aliases)

That gives you commands such as:

`firebase use dev`
`firebase deploy --project dev --only firestore:rules`

Hold off on the deploy command for now. The current repo has rules and Functions deployment config, but project-specific setup and review should happen first. Emulator tests continue using their demo-phase00 project ID.

### Where config belongs

- firebase.json: shared emulator and deploy configuration; already present.
- .firebaserc: project ID aliases; created by firebase use --add.
- Firebase web app config: belongs with the app that will initialize Firebase. This repo doesn’t currently have that integration, so don’t add a client config file yet.
- Credentials and secrets: don’t commit them. Keep service credentials and the bootstrap operator secret in Secret Manager or local untracked environment.

Once you’ve created the project, send me its project ID. I can then check the alias/config connection and map the remaining Identity Platform setup to this repository.
