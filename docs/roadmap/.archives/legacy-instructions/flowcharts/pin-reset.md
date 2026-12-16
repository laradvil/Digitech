# PIN reset and re-enrollment

Scope: an authorized administrator initiates a reset for a user who forgot their PIN or needs a replacement.

```mermaid
flowchart TD
    A[ADMIN or OWNER opens Users] --> B[Choose Initiate PIN reset for target]
    B --> C[Confirm reset]
    C -- Cancel --> D[Leave account unchanged]
    C -- Confirm --> E[Revalidate actor and target authority]
    E --> F[Remove target PIN credential]
    F --> G[Revoke prior unused activation proofs]
    G --> H[Set target PENDING_ACTIVATION]
    H --> I[Issue a new single-use 24-hour activation code]
    I --> J[Persist changes and append audit events]
    J --> K[Invalidate target's active or restored session]
    K --> L[Reveal new code once to administrator]
    L --> M[Administrator delivers code to user]
    M --> N[User activates with code and enrolls a new PIN]
    N --> O[Account becomes ACTIVE]
```

The administrator never sees or selects the replacement PIN. Reset does not immediately enroll a PIN; the user must complete the activation flow with the newly issued code.
