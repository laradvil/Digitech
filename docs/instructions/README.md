# Project Instructions and Context

Use this page as the entry point for new development conversations and
contributors working on the Project Posisu console. It maps the current sources
of truth and gives a short reading order; it does not replace the documents
below.

## Read first

1. [CONTRACT.md](./CONTRACT.md) contains the binding implementation rules and
   product constraints. Follow it when planning or changing the console.
2. [CHECKLIST](/docs/instructions/checklist/README.md) tracks development phase status and planned
   work. Use its first relevant unchecked item to identify the next task.

For a focused task, read the relevant policy, guide, or flowchart linked below.
Do not treat old planning notes or archived ADRs as newer than the current
contract and checklist.

## Development planning

- [CHECKLIST](/docs/instructions/checklist/README.md) — active mock-first roadmap and completed
  development phases.
- [Production checklist](./checklist/prod/checklist-prod.md) — later production integration
  roadmap. Keep this separate from mock development work.

## Policies and workflows

- [Development guides](./guides/README.md) — step-by-step authentication,
  planned workspace onboarding, and translation catalog workflows.
- [Authentication flowcharts](./flowcharts/README.md) — Mermaid diagrams for
  the development authentication and account-management flows.

## Keeping context current

- Update [CHECKLIST](/docs/instructions/checklist/README.md) when phase scope or completion changes;
  only record completion after the local developer reports passing build, lint,
  and test checks, as required by [CONTRACT.md](./CONTRACT.md).
- Update this index when instruction files move or new policies and workflow
  guides are added.
- Keep step-by-step procedures in [Development guides](./guides/), policy in its dedicated policy
  files, and flow diagrams in `flowcharts/`.
