# User provisioning

Scope: an authorized workspace administrator creates a pending user from **Users**.

```mermaid
flowchart TD
    A[ADMIN or OWNER opens Users] --> B[Choose Create User]
    B --> C[Enter profile and choose an assignable role]
    C --> D{Actor has users:manage in target workspace?}
    D -- No --> E[Reject request]
    D -- Yes --> F{Role and target workspace within actor authority?}
    F -- No --> E
    F -- Yes --> G{Handle or email already used?}
    G -- Yes --> H[Show conflict]
    G -- No --> I[Create PENDING_ACTIVATION user and single-role assignment]
    I --> J[Generate random activation code and salted hash]
    J --> K[Save 24-hour proof and append audit events]
    K --> L[Show one-time code reveal/copy dialog]
    L --> M[Administrator delivers code directly to user]
```

An `OWNER` can create users only in their own workspace and cannot create global `ADMIN` accounts or assign grants above their privilege boundary. The new user cannot sign in until activation succeeds.
