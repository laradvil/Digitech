# Sign-out

Scope: sign-out from `/signin:lock` or the shell account menu.

```mermaid
flowchart TD
    A[Signed-in session] --> B{Where is sign-out started?}
    B -- `/signin:lock` --> C[Choose Sign out user]
    C --> D[No PIN is required]
    D --> E{Remembered return route is New Order?}
    E -- No --> H[Clear current user and remembered ID]
    E -- Yes --> F{Unsaved draft exists?}
    F -- No --> H
    F -- Yes --> G[Show discard confirmation before sign-out]
    G -- Keep draft --> I[Cancel sign-out and keep locked session]
    G -- Discard draft --> H
    B -- Shell account menu --> J[Choose Sign out]
    J --> K[Clear current user and remembered ID]
    K --> L[Request navigation to `/signin`]
    L --> M{Leaving New Order with an unsaved draft?}
    M -- No --> N[Open `/signin`]
    M -- Yes --> O[Show route discard confirmation]
    O -- Discard --> N
    O -- Keep draft --> P[Stay on route, but session is already signed out]
    H --> N
    N --> Q[Next sign-in requires identifier and PIN]
```

The lock-screen escape hatch at `/signin:lock` does not require a PIN. Draft-aware sign-out uses the remembered terminal return route. Local E2E verification passed for keeping the locked session when draft discard is canceled.

The shell account-menu sign-out currently clears the session before route deactivation is confirmed. If the user keeps an unsaved New Order draft, the session is already signed out even though route navigation is canceled; the terminal route is no longer covered by a second lock-screen host.
