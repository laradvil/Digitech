# Firebase Setup Lessons for Phase 00

This guide records the Firebase setup completed for the non-production `posisu-dev` project and the commands used from a Fish shell. It is a handoff reference for this repository, not a production deployment guide.

## Current setup

- Firebase project: `posisu-dev` (development only).
- Firebase Authentication was upgraded to Identity Platform.
- Email/Password sign-in is enabled.
- Project MFA is enabled, and its TOTP provider is enabled with `adjacentIntervals: 5`.
- SMS MFA is not enabled in the current project configuration. `mfa.enabledProviders` is absent; the configured second-factor provider is TOTP.
- A Firebase Web app was registered for the project. Its configuration identifies the client project; no Firebase Auth client flow has been integrated into the console app yet.
- Firebase CLI alias `dev` points to `posisu-dev` in `.firebaserc`.
- Local emulators remain configured in `firebase.json`; emulator tests use `demo-phase00` explicitly.

## Project and Identity Platform setup

Create a separate development Firebase project in the [Firebase console](https://console.firebase.google.com/). Upgrade its Authentication service to Identity Platform. Under **Authentication → Sign-in method**, enable **Email/Password**. Do not enable SMS MFA for this project; the Phase 00 policy calls for TOTP for platform ADMINs.

Register a Web app from **Project Overview → Add app → Web**. Hosting is not required for registration. The generated Firebase web config contains client configuration such as `apiKey`, `authDomain`, `projectId`, and `appId`; it is not a service-account credential. Do not paste service-account keys, OAuth tokens, or bootstrap secrets into source files or chat.

The Identity Platform project MFA state must be enabled separately from the TOTP provider config. The working update included both `mfa.state: ENABLED` and a TOTP `providerConfigs` entry. The earlier update that omitted the overall `mfa.state` returned `mfa.state: DISABLED`; seeing the TOTP provider enabled alone was not sufficient.

## Fish shell commands

Run Google Cloud and Firebase CLI commands in a terminal on your machine. The commands below can be run from the repository root. The root package already includes `firebase-tools`, so use `pnpm exec firebase`; the bare `firebase` command was not found in this Fish environment.

Fish uses `set NAME value` and command substitution `(command)`. Bash assignment syntax such as `TOKEN="$(command)"` is not the Fish form; the Fish equivalents are `set TOKEN (command)`.

### Authenticate and select the Google Cloud project

```fish
gcloud auth login
gcloud auth list
gcloud config set project posisu-dev
gcloud services enable identitytoolkit.googleapis.com
```

`gcloud auth print-access-token` prints a temporary credential. Never share the token or save it in the repository.

### Enable project MFA and TOTP

This is the corrected Fish command. It enables MFA as an available capability and configures TOTP as the second-factor provider. It does not request SMS MFA or make MFA mandatory for every project user.

```fish
set PROJECT_ID posisu-dev
set ACCESS_TOKEN (gcloud auth print-access-token)

curl --fail-with-body -X PATCH \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT_ID/config?updateMask=mfa" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -H "X-Goog-User-Project: $PROJECT_ID" \
  -d '{"mfa":{"state":"ENABLED","providerConfigs":[{"state":"ENABLED","totpProviderConfig":{"adjacentIntervals":5}}]}}'
```

Use `gcloud auth login` before this command if the token is missing or the API returns `401 UNAUTHENTICATED`. A `403` means the signed-in account lacks permission to update the project configuration.

### Read the MFA configuration

```fish
set PROJECT_ID posisu-dev
set ACCESS_TOKEN (gcloud auth print-access-token)

curl -sS \
  "https://identitytoolkit.googleapis.com/admin/v2/projects/$PROJECT_ID/config" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "X-Goog-User-Project: $PROJECT_ID"
```

Expected relevant fields:

```json
{
  "mfa": {
    "state": "ENABLED",
    "providerConfigs": [
      {
        "totpProviderConfig": { "adjacentIntervals": 5 },
        "state": "ENABLED"
      }
    ]
  }
}
```

`mfa.state: ENABLED` means MFA can be used. `MANDATORY` means MFA is required for every user in the project; that is not the selected setting. TOTP appears in `providerConfigs`. SMS MFA is represented separately in `mfa.enabledProviders` as `PHONE_SMS`. The current response did not contain that field. `smsRegionConfig` controls allowed SMS regions; its presence does not enable SMS MFA. Phone number sign-in is also separate from SMS MFA.

### Sign in to Firebase CLI and add the project alias

```fish
pnpm exec firebase --version
pnpm exec firebase login
pnpm exec firebase use --add
pnpm exec firebase use
pnpm exec firebase use dev
```

In the `use --add` prompts, select `posisu-dev` and enter `dev` as the alias. `.firebaserc` should contain:

```json
{
  "projects": {
    "dev": "posisu-dev"
  }
}
```

If `pnpm exec firebase --version` cannot find the CLI, run `pnpm install` from the repository root and retry. The project alias is not a credential. Do not set a production project as the default.

## Emulator and deployment boundary

`firebase.json` configures the local Auth emulator on port `9099`, Firestore emulator on `8080`, and Functions emulator on `5001`. Existing emulator scripts explicitly use the demo project `demo-phase00`; adding the `dev` alias does not change those commands.

Do not deploy rules or functions to `posisu-dev` as part of the current configuration task. A deploy command was previously shown as an example, but is intentionally not part of this setup:

```fish
# Do not run yet; this would deploy Firestore rules to the cloud project.
pnpm exec firebase deploy --project dev --only firestore:rules
```

Never deploy with a default/active project you have not checked. Review `firebase use` and pass an explicit `--project` for any future deployment approved by the developer.

## What enabling TOTP does and does not do

Enabling the project MFA state and TOTP provider makes TOTP available to Firebase Auth. It does not enroll a user, make every user use MFA, implement the app's enrollment or sign-in screens, or prove the real TOTP flow end to end. Phase 00 requires platform ADMINs to enroll TOTP and requires the trusted boundary to reject platform ADMIN access without verified TOTP. The current console app has no Firebase Auth integration; frontend Auth remains gated by the backend freeze. The Cloud Functions task was tested against emulators and has not been deployed to `posisu-dev`.

The active `phase-00/firebase-dev-project-config` task records the project alias and setup documentation only. Real non-production ADMIN enrollment and TOTP sign-in verification must be tracked as separate implementation/verification work before the Phase 00 backend freeze is approved.

## Official references

- [Firebase TOTP MFA setup](https://firebase.google.com/docs/auth/web/totp-mfa)
- [Identity Platform project configuration API](https://cloud.google.com/identity-platform/docs/reference/rest/v2/Config)
- [Firebase CLI project aliases](https://firebase.google.com/docs/cli#manage-project-aliases)
