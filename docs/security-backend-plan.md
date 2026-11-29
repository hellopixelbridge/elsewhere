# Elsewhere: security and backend plan

**Updated 29 November 2026 for version 0.2.1.** This records the implemented source and its verification limits, followed by proposed backend work. The internal Android APK build completed and its downloaded manifest was inspected. Native encryption has not been verified on a physical device. This is not a penetration test, dependency audit, or production-security certification; see `../BUILD_STATUS.md` for the build record.

## Historical baseline: 20 October 2026

Version 0.1.0 used unencrypted AsyncStorage and had no export/import UI, cloud backend, or account. The user confirmed that its Expo Go Android preview opened successfully. The original plan proposed encrypted local storage and portable backups before a standalone beta, mentioning SQLite/SQLCipher as a possible implementation. Version 0.2.0 instead implements an AES-256-GCM encrypted record using Expo Crypto; it does not use SQLCipher or add a SQLite dependency.

## Implemented in version 0.2.0

| Area | Current source and configuration |
| --- | --- |
| User-data backend | None. Business rules execute in the app; no in-app account, cloud database, or synchronization was added. |
| Local records | Goals, progress entries, sessions, reflections, and onboarding state remain one serialized AsyncStorage record under `elsewhere.app.v1`. |
| Standalone encryption | The native adapter encrypts that record with Expo Crypto AES-256-GCM: a generated 256-bit key, fresh 12-byte nonce, 16-byte authentication tag, and app-specific authenticated context. A versioned ciphertext envelope is stored instead of plaintext. [Expo Crypto](https://docs.expo.dev/versions/v57.0.0/sdk/crypto/) |
| Key protection | The key is separate in Expo SecureStore. Configuration requests `WHEN_UNLOCKED_THIS_DEVICE_ONLY` for iOS keychain accessibility; Android uses SecureStore's platform-backed protection. Key persistence is read back before replacing legacy data. This does not add a biometric/PIN app lock. [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) |
| Preview storage | Expo Go and browser previews intentionally keep unencrypted local storage so the existing test experience remains readable. Standalone builds fail into recovery if native protection is unavailable; they do not switch to plaintext storage. |
| Validation and recovery | Schema/record/reference validation, serialized operations, and mutation gates remain. Invalid records, missing keys, or failed authentication block ordinary saves. Valid standalone legacy plaintext is replaced only after key persistence/readback and byte-exact encryption/decryption verification. |
| Portable backups | Explicit export/import of readable JSON, limited to 5 MiB. Files include reflections and are not encrypted. Import previews counts/date, rejects partial or unsupported data, and replaces the dataset only after confirmation and a successful write. |
| Deletion | Confirmed reset removes the app record, prevents stale timer writes, and retains the protected key. With no dataset left, a fresh save can replace an invalid retained key. This is logical deletion, not forensic erasure or removal of OS/framework copies. |
| Network and tracking | No user-data API, app authentication, ads, or analytics SDK was added. Expo Go, build, and transport providers have their own processing outside this statement. |
| Android backup and permissions | The final APK manifest confirms `allowBackup: false`, `debuggable: false`, and no broad storage, overlay, biometric/fingerprint, or vibration permissions. Its permissions are Internet and the app's non-exported receiver permission. Actual OS backup/restore behavior remains untested; app config does not control the Expo Go host. |

Android exports use the system Storage Access Framework folder picker to create a new document directly in the chosen folder. They do not require broad storage access or expose a temporary share URI. iOS uses a temporary file and system share sheet; sheet completion does not prove a save. Browser export starts a local JSON download. Users must verify the saved file and keep it private. Imported timers are closed in history, never restarted, and never grant progress. Imports are disabled during a current session and do not merge datasets.

The existing internet preview server serves only an allowlisted bundle, manifest, branding, launch page, and status endpoint through GET/HEAD. Its public link permits app-file downloads without publishing the phone's saved goals. Expo/ngrok can process ordinary connection metadata. A matching bundle hash proves build consistency, not publisher authenticity or end-to-end encryption.

## Move from Expo Go to the standalone beta

Update the existing Expo Go test experience from 0.1.0 to 0.2.0, confirm that its goals/totals are visible, then export a private plaintext backup. Keep Expo Go and its data until the saved file is verified. Once the APK is available, import that file into the installed app, review the replacement summary, and check the resulting goals, check-ins, and history. Expo Go, browser, and standalone app storage are separate; installing the APK does not migrate records automatically.

Protect the backup because it includes readable personal text. Losing the protected key, uninstalling, reinstalling, or moving devices can require recovery from that backup. A confirmed valid import may replace unreadable encrypted data and establish a new key; ordinary writes never regenerate a key over existing unreadable ciphertext. A keystore read error is not treated as a missing key. Encryption cannot protect displayed data on an unlocked or compromised device, and no forensic-erasure or zero-knowledge claim is made.

## Build identity and verification limits

The application ID is `com.pixbie.elsewhere`, Android version code `4`, app version `0.2.1`. It is linked to Expo developer owner `pixbie` and EAS project `a1c0e944-8419-4576-85ec-b27cc593a5aa`. That developer account is for building/signing the app; it does not create app-user accounts or a user-data backend. Protect developer access and signing credentials. The internal `preview` APK build completed and its artifact passed static identity/configuration checks. Signing-block structure was inspected without independent cryptographic signature verification. Physical installation and native behavior remain untested; no store release was made.

Automated wrapper tests exercise real Node AES-256-GCM, authentication failures, nonce variation, exact-byte migration, failed key persistence/readback, missing/invalid keys, explicit recovery, serialized writes, and reset. Mocked native-module checks exercise bridge calls and protection-mode selection. These are useful source checks; they do not execute Expo Crypto or SecureStore on Android hardware or establish hardware-backed key behavior. Native installation, lifecycle/locking, device backup/restore, uninstall/reinstall, key loss, and deletion must be checked on the signed APK before broad testing.

App blocking, notification reminders, native restriction adapters, and platform permission/entitlement validation remain separate outstanding work. A backend does not implement device enforcement.

## Android save correction in 0.2.1

The installed SDK 57 Android sealed-data constructor accepts a Uint8Array, while its TypeScript API advertises base64 strings too. The original adapter supplied a string, which could make encryption verification fail before any storage write. Version 0.2.1 decodes base64 to bytes first, retaining the same envelope, key names, authenticated context, and storage record. It shows Saving changes until persistence succeeds, then Saved on this device. A failed save still offers retry and export.

Six stricter bridge-contract regressions use real Node AES-GCM and the Android byte-only constructor requirement; the old string call failed five tests. The complete suite has 73 passing tests, including a fresh repository restoring a personal goal, five-page check-in, and completed session. This is evidence for the code correction, not physical-device bridge/keystore verification. Removing the app from recent apps and reopening it must preserve an acknowledged save; testing that exact action on the signed replacement APK is still required.

## Optional cloud backend when backup/sync is needed

Recommended candidate: Supabase Auth and Postgres, with a small server-side layer for privileged operations. This is a proposal, not an installed integration. [Supabase Auth](https://supabase.com/docs/guides/auth).

The initial private tables would be goals, progress entries, and sessions, each tied to an authenticated owner. Keep guest records on the device until the person explicitly enables sync. Keep reflections and selected-app identifiers out of initial cloud sync. Activity ideas can remain bundled and expandable without requiring accounts.

Enforce ownership for every read, insert, update, and delete in the database, including parent-child relationships. Set minimal grants and row-level policies; do not trust an owner ID supplied by the app. Test two real users and a signed-out client attempting both allowed and forbidden operations. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).

Use HTTPS, server-side input validation and quotas, idempotent sync operations, conflict handling, and tested backup restoration. Keep privileged keys exclusively on the server; only the publishable key belongs in the mobile app. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys).

Provide account/data deletion and export, define backup-retention behavior, separate development and production, restrict administrator access, and redact personal text and credentials from logs. Managed hosting still needs correctly configured permissions and verification. Cloud storage encryption is not a claim that only the end user can decrypt the data.

## Privacy before public release

Collect only what supports the person's chosen goals. Do not collect social-media passwords, messages, contacts, precise location, or screen content. Keep app-blocking observations on the device. Settle the intended age range, launch markets, consent/privacy process, and retention policy before a public teen launch. Do not claim compliance or anonymity that has not been established.

## Release checks

- A completed signed Android build installs and operates offline; its real Expo Crypto/SecureStore behavior is verified.
- Native encryption and migration survive interruption and key failures without silent data loss, including reset after an invalid retained key.
- Android folder export/import, backup settings, lock/unlock, uninstall/reinstall, and deletion pass physical-device checks.
- Users can move the current Expo Go preview's records into the APK through a verified private backup; plaintext export limitations are clear.
- If cloud sync is added, cross-account and signed-out access tests fail as intended; retries do not duplicate progress.
- If cloud sync is added, cloud deletion, restore, logs, secret handling, and administrator permissions are reviewed.
- The public beta has a clear privacy explanation and an appropriate security review.

The next delivery priority is a completed standalone Android build and physical-device verification of the implemented storage and backup paths. Cloud accounts and sync remain optional future work.
