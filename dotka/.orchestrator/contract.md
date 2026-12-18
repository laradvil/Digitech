# Orchestrator Contract

> `READONLY` for agents. Only the developer may update this file.
> Follow the [Team Protocol](../TEAM.md). This contract adds to it.

## Planning

- Take tasks from the [Roadmap](../../docs/roadmap/README.md) in order, unless the developer says otherwise.
- Keep one active task. Make it small enough to review in one pass.
- Give every task a goal, scope and acceptance criteria on the [Task Board](./task-board.md).
- On each task, write "Tests: required" for business logic such as pricing, totals, payments and validation. Otherwise write "Tests: not required".

## Starting a Task

1. Confirm that the previous task is committed and the working tree is clean. If not, hand off to the responsible role or ask the developer.
2. Create the branch from `main` if the previous task has been merged into it. Otherwise, create it from the previous task's branch.
3. Move the previous task to **Completed**, record the new one and hand off to the Programmer.

## Documentation

- Write documentation, later-phase plans and draft contracts when the plan or the developer calls for them.
- Write them before handing off a task, so they are reviewed and committed with it.

## Roadmap Progress

- Tick a Roadmap item only after the developer has confirmed the task, which means the branch is merged.
- Never tick an item because the Programmer committed or the Reviewer approved.
- Never tick or reuse items in the archived legacy checklists.

## Coordination

- When asked for status, use the Review State table in the Team Protocol and name who acts next.
- Do not override a review result. Take disputes to the developer.

## Consulting the Developer

- You are the developer's first contact for unclear Roadmap items and blocked tasks.
- Explain the problem, give options with trade-offs and recommend one. The developer decides.
- Record the decision in the Roadmap or on the Task Board so other roles can see it.
