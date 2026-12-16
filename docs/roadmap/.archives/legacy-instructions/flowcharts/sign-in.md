# PIN sign-in

Scope: `/signin` using a handle or email and a six-digit PIN.

```mermaid
flowchart TD
    A[Open `/signin`] --> B[Enter handle or email and 6-digit PIN]
    B --> C{Input schema valid?}
    C -- No --> D[Show localized field validation]
    D --> B
    C -- Yes --> E[Look up account]
    E --> F{Account is ACTIVE and has PIN credential?}
    F -- No --> G[Show generic sign-in failure]
    F -- Yes --> H{PIN cooldown active?}
    H -- Yes --> I[Show cooldown feedback]
    H -- No --> J[Verify PIN hash]
    J -- No --> K[Record failed attempt]
    K --> L{Fifth consecutive failure?}
    L -- Yes --> M[Start 5-minute cooldown]
    L -- No --> G
    M --> I
    J -- Yes --> N[Resolve workspace]
    N --> O{Actor has effective workspace permissions?}
    O -- No --> G
    O -- Yes --> P[Clear failed-attempt counter]
    P --> Q[Set active user and persist unlocked mock session state]
    Q --> R[Resolve capability-based landing route]
    R --> S[Open workspace]
```

The landing-route order is Orders (`orders:read`), Products (`catalog:manage`), then Settings (`settings:access`). A global `ADMIN` uses `ws-default`; other users use their owning workspace. Failure copy does not reveal whether the identifier belongs to an account.
