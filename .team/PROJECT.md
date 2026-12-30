# Project Binding

> Developer-owned. Agents read it and never edit it.
> It holds values for this repository. It cannot override the [Team Protocol](./TEAM.md).
> Confirm these project-specific values before the first task.

## Project

- **Name:** project-posisu
- **Summary:** Multi Tenant Retail Angular Web App

## Repository

- **Main branch:** dev/v2
- **Branch pattern:** `P<phase-number>T<task-number>-short-name`
- **Project Contract:** `../docs/contract.md` (or `none`)
- **Roadmap:** `../docs/roadmap.md` (`none`; without one the Orchestrator plans from the task board's Backlog)
- **Documentation folder:** `docs/`

## Testing

- **Testing policy:** `shared`
  - `reviewer-only`: only the Reviewer writes or runs tests, builds and linters.
  - `shared`: the Programmer may run them too; the Reviewer still decides approval.
- **Verify command:** `none` (a test-free command, or `none` for static review only; unit tests are controlled by [config.json](./config.json))
- **Unit tests are required for:** business rules, money, permissions and security, data validation, bug fixes (used only when `reviewer.unitTests` is `enabled`)

### Verification matrix

| When the change touches | Non-unit-test verification | Unit-test coverage |
| --- | --- | --- |
| Any library | Typecheck and lint for affected projects | If required and enabled, targeted tests |
| Routes, guards, i18n or app composition | Build the app | If required and enabled, targeted tests |
| A repository, boundary or mock | Typecheck and lint the affected projects | Mock and conformance tests, if required and enabled |
| Broad changes or a refactor | Build, typecheck and lint affected projects | Full test suite, if required and enabled |
| Anything | Shared verify script only if it has a test-free mode when unit tests are disabled | Never run bundled tests when disabled |

## Skills

Prefer skills kept inside the repository. If a listed skill is missing, say so and continue without it.

| Role | Skill | Location | Use for |
| --- | --- | --- | --- |
| Orchestrator | documentation-writer | `../.agents/skills/documentation-writer/` | Documentation and plans |
| Orchestrator | angular-developer | `../.agents/skills/angular-developer/` | Scoping Angular tasks |
| Programmer, Reviewer | angular-developer | `../.agents/skills/angular-developer/` | Angular |
| Programmer, Reviewer | typescript-advanced-types | `../.agents/skills/typescript-advanced-types/` | TypeScript types |
| Programmer, Reviewer | tailwind-design-system | `../.agents/skills/tailwind-design-system/` | Tailwind CSS |
| Programmer, Reviewer | zod | `../.agents/skills/zod/` | Schema validation |

## Rules for the Programmer

- Follow the reuse order in the Project Contract before writing anything new.
- Tailwind CSS is the primary styling method. Any custom CSS must meet the Project Contract.
- Strict TypeScript. Validate external data with schemas.

## Rules for the Reviewer

- Check that the change reuses existing shared components before adding new ones.
- Check styling against the Project Contract.
- Keep typechecking, linting and builds separate from unit-test execution. Do not run `nx test`, `vitest`, Jest or test-bearing aggregate commands when Reviewer unit tests are disabled.
