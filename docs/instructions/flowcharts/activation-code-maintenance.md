# Activation-code reissue and revocation

Scope: an authorized administrator manages activation proofs for a pending account.

```mermaid
flowchart TD
    A[ADMIN or OWNER opens pending user in Users] --> B{Choose action}
    B -- Reissue Code --> C[Revalidate actor, target, and pending status]
    C --> D[Revoke all prior unused proofs]
    D --> E[Generate new code and salted hash]
    E --> F[Store proof with 24-hour expiry and append audit event]
    F --> G[Reveal code once for copying]
    G --> H[Deliver new code to user]
    B -- Revoke activation code --> I[Confirm revocation]
    I -- Cancel --> J[Keep existing proof unchanged]
    I -- Confirm --> K[Mark every unused proof revoked]
    K --> L[Append audit event]
    L --> M[User cannot activate until a new code is issued]
```

Reissue is available only while the account is `PENDING_ACTIVATION`. Revoked, used, or expired codes cannot activate an account.
