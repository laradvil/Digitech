# Suspension and reactivation

Scope: an authorized administrator blocks or restores a managed user's account.

```mermaid
flowchart TD
    A[ADMIN or OWNER opens Users] --> B[Choose Suspend account]
    B --> C[Confirm action]
    C -- Cancel --> D[Leave account unchanged]
    C -- Confirm --> E[Check actor authority and last active OWNER safeguard]
    E --> F{Safeguards pass?}
    F -- No --> G[Reject suspension]
    F -- Yes --> H[Set SUSPENDED; preserve PIN credential]
    H --> I[Append audit event and revalidate target session]
    I --> J[Block sign-in and unlock]
    J --> K[Administrator chooses Reactivate account]
    K --> L{PIN credential exists?}
    L -- Yes --> M[Set ACTIVE]
    L -- No --> N[Set PENDING_ACTIVATION]
    M --> O[Append reactivation audit event]
    N --> O
    O --> P{Pending user needs activation code?}
    P -- Yes --> Q[Reissue activation code from Users]
    P -- No --> R[User signs in with existing PIN]
    Q --> S[User activates with code and enrolls PIN]
```

Suspension preserves the stored PIN but blocks both public sign-in and in-session unlock. Reactivation of an account without a PIN leaves it pending; issue or reissue an activation code before the user can enroll a PIN.
