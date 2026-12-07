# Role, grant, and session revalidation

Scope: a managed user receives a role change or a role's grants change.

```mermaid
flowchart TD
    A[Authorized actor changes assignment or grants] --> B[Validate actor and active workspace]
    B --> C{Change allowed by privilege and invariants?}
    C -- No --> D[Reject and preserve current access state]
    C -- Yes --> E[Persist role/grant change and append audit event]
    E --> F[Revalidate active sessions and bump session revision]
    F --> G{Target remains ACTIVE with effective permissions?}
    G -- No --> H[Invalidate target session and clear remembered identity]
    G -- Yes --> I[Keep session; recompute capabilities and route access]
    I --> J{Current route still authorized?}
    J -- Yes --> K[Continue current session]
    J -- No --> L[Route to capability-based landing page]
```

Route guards and repository boundaries enforce permissions independently. UI visibility does not grant authorization. Built-in roles are locked, actors cannot elevate themselves, and each workspace must retain at least one active `OWNER`.
