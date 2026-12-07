# Sign-out

Scope: sign-out from an in-session lock screen or the shell account menu.

```mermaid
flowchart TD
    A[Signed-in session] --> B{Where is sign-out started?}
    B -- In-session lock screen --> C[Choose Sign out user]
    C --> D[No PIN is required]
    D --> E{Current route is New Order?}
    E -- No --> H[Clear current user and remembered ID]
    E -- Yes --> F{Unsaved draft exists?}
    F -- No --> H
    F -- Yes --> G[Show discard confirmation before sign-out]
    G -- Keep draft --> I[Cancel sign-out and keep locked session]
    G -- Discard draft --> H
    B -- Shell account menu --> J[Choose Sign out]
    J --> K[Clear current user and remembered ID]
    K --> L[Request navigation to public lock screen]
    L --> M{Leaving New Order with an unsaved draft?}
    M -- No --> N[Open public lock screen]
    M -- Yes --> O[Show route discard confirmation]
    O -- Discard --> N
    O -- Keep draft --> P[Stay on route, but session is already signed out]
    H --> N
    N --> Q[Next sign-in requires identifier and PIN]
```

The lock-screen escape hatch does not require a PIN. On `/terminal/orders/new`, it asks whether to discard a non-empty draft before removing the session. Canceling that confirmation keeps the user signed in and locked.

The shell account-menu sign-out currently clears the session before route deactivation is confirmed. If the user keeps an unsaved New Order draft, the session is already signed out even though route navigation is canceled; the lock screen covers the still-open route.
