# Session lock, unlock, and refresh

Scope: manual or inactivity lock, PIN reauthentication, and persisted mock
session state after a page reload.

```mermaid
flowchart TD
    A[Active user in workspace] --> B{Lock trigger?}
    B -- Manual --> C[Persist locked state]
    B -- Personal inactivity timeout --> C
    C --> D[Open `/signin:lock`]
    A -- Browser refresh --> E[Read remembered user ID and lock state]
    E --> F{Account active and still authorized?}
    F -- No --> G[Clear remembered session and open `/signin`]
    F -- Yes --> H{Persisted lock state?}
    H -- Unlocked --> I[Restore user, resolve workspace, and open terminal]
    I --> J[Start a fresh inactivity window]
    H -- Locked --> D
    D --> K[Keep authorized lock-screen widgets visible]
    D --> L[Enter same user's 6-digit PIN]
    L --> M[Revalidate account, workspace, and permissions]
    M --> N{Session still valid?}
    N -- No --> G
    N -- Yes --> O{Cooldown active?}
    O -- Yes --> P[Show cooldown feedback]
    P --> L
    O -- No --> Q[Verify PIN hash]
    Q -- No --> R[Record failure and possibly start cooldown]
    R --> L
    Q -- Yes --> S[Clear failure counter and persist unlocked state]
    S --> I
```

Local storage keeps the mock user ID and explicit lock state in separate keys;
neither contains a PIN or PIN hash. Legacy entries containing only an ID
restore unlocked. Manual and timeout locks persist until PIN reauthentication.
The inactivity timestamp stays in memory, so each reload starts a new full
timeout window. Sign-out and session invalidation clear both keys. Signed-out
`/signin` sessions hide user/workspace widgets and use guest display defaults.
