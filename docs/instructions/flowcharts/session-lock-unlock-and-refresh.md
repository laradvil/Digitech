# Session lock, unlock, and refresh

Scope: manual or inactivity lock, PIN reauthentication, and remembered identity after a page reload.

```mermaid
flowchart TD
    A[Active user in workspace] --> B{Lock trigger?}
    B -- Manual --> C[Show in-session lock screen]
    B -- Personal inactivity timeout --> C
    B -- Browser refresh --> D[Read remembered user ID]
    D --> E{Account active and still authorized?}
    E -- No --> F[Clear remembered identity and show public sign-in]
    E -- Yes --> G[Restore user and workspace as locked session]
    G --> C
    C --> H[Keep authorized lock-screen widgets visible]
    C --> I[Enter same user's 6-digit PIN]
    I --> J[Revalidate account, workspace, and permissions]
    J --> K{Session still valid?}
    K -- No --> F
    K -- Yes --> L{Cooldown active?}
    L -- Yes --> M[Show cooldown feedback]
    M --> I
    L -- No --> N[Verify PIN hash]
    N -- No --> O[Record failure and possibly start cooldown]
    O --> I
    N -- Yes --> P[Clear failure counter and lock requirement]
    P --> Q[Resume same user, workspace, and route]
```

The local-storage value contains only the mock user's ID, not a PIN or credential hash. It restores a locked session and is cleared by sign-out or session invalidation. Guest lock screens hide user/workspace widgets and use guest display defaults.
