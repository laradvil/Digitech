# Failed PIN attempts and cooldown

Scope: repeated invalid PINs during sign-in or in-session unlock.

```mermaid
flowchart TD
    A[Submit PIN] --> B{Known eligible account with credential?}
    B -- No --> C[Return generic authentication failure]
    B -- Yes --> D{Cooldown still active?}
    D -- Yes --> E[Reject attempt and show cooldown feedback]
    D -- No --> F[Verify PIN hash]
    F -- Valid --> G[Reset failed count and clear cooldown]
    G --> H[Sign in or resume session]
    F -- Invalid --> I[Increment consecutive failed attempts]
    I --> J{Attempt count reaches 5?}
    J -- No --> C
    J -- Yes --> K[Set cooldown for 5 minutes]
    K --> E
    E --> L[Wait until cooldown expires]
    L --> A
```

Cooldown is temporary; it does not automatically suspend an account. After an expired cooldown, a new failed attempt starts a fresh count.
