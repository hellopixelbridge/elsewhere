# Elsewhere: security and backend plan

20 October 2026. Status review of the current source and testing server, followed by proposed work. This is not a penetration test, dependency audit, or production-security certification. The user has reported that the Android preview opens successfully; the device checks below remain outstanding. No live backend or new account was created for this review.

## What exists today

| Area | Verified in the current implementation |
| --- | --- |
| User-data backend | None. Business rules execute in the app; there is no account, cloud database, or sync service. |
| Local records | Goals, progress entries, sessions, reflections, and onboarding state are serialized under one AsyncStorage key. |
| Encryption | No app-level encryption. AsyncStorage is not a secret store; device and host-app protections are the present boundary. [React Native security](https://reactnative.dev/docs/security) |
| Data integrity | Load/save validation checks schema, sizes, values, references, units, and duplicate session credit. Serialized writes and guarded recovery preserve unreadable originals instead of silently overwriting them. These checks do not authenticate records against local tampering. |
| Deletion | A confirmed reset removes the app's storage key and clears its state. It prevents timer writes from restoring the old dataset. It is logical deletion, not a guarantee of forensic erasure or removal of framework/OS copies. |
| Backup and portability | No cloud backup or export/restore UI. Data can be lost after storage removal or if an unsaved change is followed by closure. Expo Go data does not automatically migrate into a standalone app. |
| Network and tracking | No app API calls, authentication, ads, or analytics SDK found in the reviewed app source/direct dependencies. This does not describe Expo Go or transport providers' independent processing. |
| Android backup | `allowBackup: false` is configured for a future standalone build. It has not been checked on an APK and does not configure the Expo Go host. |

The preview server only serves an allowlisted bundle, manifest, branding, launch page, and status endpoint using GET/HEAD. It has no goal-upload or goal-reading endpoint and no directory browsing. The public HTTPS link allows others to download the app files; it does not publish the phone's saved records. Expo/ngrok can process ordinary connection metadata. A matching download hash verifies consistency with our build, not independent publisher authenticity or end-to-end encryption.

## Recommended order

### 1. Strengthen the standalone Android beta

Keep the core goals, ideas, and timer usable without an account. Before broader testing, add encrypted local storage with a per-install random key protected by OS-backed secure storage. Keep small credentials/keys separate from the main dataset. Expo SecureStore is intended for small secrets; Expo's SQLite integration supports SQLCipher, which requires a native build and is unavailable in Expo Go. [Expo storage guide](https://docs.expo.dev/develop/user-interface/store-data/), [SDK 57 SQLite encryption](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/#sqlcipher).

Add an explicit export/import and migration path before asking testers to rely on persistent progress. Test interruption, failed migration, missing keys, reset, uninstall/reinstall, and backup/restore on real devices. Preserve the old dataset until migration succeeds; explain recovery limits. Encryption does not make a compromised or unlocked device risk-free.

Use an owned application identifier and signed release builds. Protect signing and developer accounts, review release dependencies, and keep test tooling separate from the installed app. Native app blocking needs its own permission and lifecycle testing; a backend does not implement device enforcement.

### 2. Add an optional cloud backend when backup/sync is needed

Recommended candidate: Supabase Auth and Postgres, with a small server-side layer for privileged operations. This is a proposal, not an installed integration. [Supabase Auth](https://supabase.com/docs/guides/auth).

The initial private tables would be goals, progress entries, and sessions, each tied to an authenticated owner. Keep guest records on the device until the person explicitly enables sync. Keep reflections and selected-app identifiers out of initial cloud sync. Activity ideas can remain bundled and expandable without requiring accounts.

Enforce ownership for every read, insert, update, and delete in the database, including parent-child relationships. Set minimal grants and row-level policies; do not trust an owner ID supplied by the app. Test two real users and a signed-out client attempting both allowed and forbidden operations. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).

Use HTTPS, server-side input validation and quotas, idempotent sync operations, conflict handling, and tested backup restoration. Keep privileged keys exclusively on the server; only the publishable key belongs in the mobile app. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

Provide account/data deletion and export, define backup-retention behavior, separate development and production, restrict administrator access, and redact personal text and credentials from logs. Managed hosting still needs correctly configured permissions and verification. Cloud storage encryption is not a claim that only the end user can decrypt the data.

### 3. Review privacy before public release

Collect only what supports the person's chosen goals. Do not collect social-media passwords, messages, contacts, precise location, or screen content. Keep app-blocking observations on the device. Settle the intended age range, launch markets, consent/privacy process, and retention policy before a public teen launch. Do not claim compliance or anonymity that has not been established.

## Release checks

- Local encryption and migration survive interruption and key failures without silent data loss.
- Signed Android build behavior, backup settings, deletion, and offline operation pass device checks.
- If cloud sync is added, cross-account and signed-out access tests fail as intended; retries do not duplicate progress.
- Cloud deletion, restore, logs, secret handling, and administrator permissions are reviewed.
- The public beta has a clear privacy explanation and an appropriate security review.

The next implementation priority is the standalone Android beta with stronger local storage and data portability. Cloud accounts and sync can follow as an optional feature.
