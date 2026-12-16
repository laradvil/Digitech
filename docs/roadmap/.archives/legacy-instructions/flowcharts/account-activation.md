# Pending-account activation

Scope: a pending user proves possession of a one-time activation code and enrolls a PIN.

```mermaid
flowchart TD
    A[Open lock screen] --> B[Choose Activate account]
    B --> C[Enter handle or email, activation code, and new 6-digit PIN]
    C --> D{Input schema valid?}
    D -- No --> E[Show localized field validation]
    E --> C
    D -- Yes --> F[Find account]
    F --> G{Account is PENDING_ACTIVATION?}
    G -- No --> H[Show generic activation failure]
    G -- Yes --> I[Find unused, unrevoked, unexpired proof]
    I --> J{Activation code hash matches?}
    J -- No --> H
    J -- Yes --> K[Hash PIN with per-user salt]
    K --> L[Mark proof used and save PIN credential]
    L --> M[Set account ACTIVE and record audit events]
    M --> N[Set active user and remember user ID]
    N --> O[Resolve workspace and landing route]
    O --> P[Open workspace]
```

Activation codes are single-use and valid for 24 hours. The raw code is revealed once to the issuing administrator; only its salted hash is stored. Suspended and active accounts cannot use the pending-account activation path.
