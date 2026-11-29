# Build status

## Android persistence correction 0.2.1 — 29 November 2026

- Internal APK build completed: [EAS build 04e19ad3](https://expo.dev/accounts/pixbie/projects/elsewhere-focus/builds/04e19ad3-4b7f-499c-a7a0-95afb14c375f). APK: 77,779,092 bytes. The APK manifest, ZIP directory, and Hermes header were checked through bounded range reads. A full APK hash, whole-archive CRC, and cryptographic signature verification were not performed. All Expo Doctor checks passed in EAS, and the cloud post-install hook passed TypeScript and all 73 tests against the locked dependencies. The specific recent-apps regression still needs confirmation on the user's phone.

- Corrected the native encryption adapter: Expo Crypto 57.0.4's Android `fromCombined` constructor requires a `Uint8Array`, despite its public TypeScript signature accepting a base64 string. The adapter now decodes stored base64 into bytes before creating sealed data. The previous string call could reject encryption verification and prevent writes while optimistic edits remained visible in memory.
- Added a native cipher factory and stricter bridge-contract tests using real Node AES-GCM and Android's byte-only constructor requirement. The original string call failed five of six new tests; the corrected call passes all six. A fresh cipher/repository restores a personal goal, its five-page check-in, and a completed session without rewriting stored bytes or replacing the protected key.
- Local TypeScript and all 73 tests passed before the SDK patch refresh. The locked SDK 57 patches include Expo 57.0.34 and Core 57.0.26. The Core archive could not be downloaded reliably on this computer, so the EAS post-install hook repeats TypeScript and the full test suite against the locked dependencies on the build server. These tests model the native argument contract; they do not execute the Android bridge or prove physical-device persistence.
- The app now shows “Saving changes…” until its queued write succeeds, then “Saved on this device.” Failed writes retain the existing retry notice. Encryption format, storage identifiers, application ID, and backup format are unchanged.
- Release target: Android version `0.2.1`, version code `4`, using the existing signing credentials. Physical verification must create a goal and check-in, wait for the saved indicator, remove the app from recent apps, and reopen it to compare the exact total. Test process termination separately from simply backgrounding.
- Supplied backup files were validated locally. They contain no personal goals/check-ins; one contains two completed sessions. Those files cannot recover goal records that they do not contain. User backup contents are not committed or uploaded.


## Android beta 0.2.0 — 21 October 2026

- Corrected the removed SDK 57 top-level `splash` setting using the matching `expo-splash-screen` plugin, preserving the original cream background and artwork. Both local Expo Doctor 1.21.5 and the replacement EAS build passed all 21 checks. TypeScript and all 67 tests passed again. Build 2 completed with the schema warning; build 3 replaces it. Release splash appearance still needs a physical-device cold launch.
- Added versioned JSON backup export/import, explicit replacement review, a 5 MiB file bound, complete record validation, and safe imported timer handling.
- Android export saves directly into a user-selected folder through the Storage Access Framework. iOS uses the share sheet; browser export requests a local download. Backup files are readable plaintext.
- Standalone native builds use AES-256-GCM snapshot encryption and an Expo SecureStore key. Expo Go/browser previews intentionally retain their existing unencrypted data. No standalone plaintext fallback is allowed.
- Added migration, authentication/tampering, missing-key recovery, durable replacement, concurrency, and reset regression tests. Full suite: 67 passed. TypeScript passed.
- Real Node AES-GCM exercises the storage wrapper. Mocked Expo-module checks exercise native bridge calls and Unicode encoding; these do not verify hardware encryption or SecureStore on a physical phone.
- Browser checks passed on an isolated test origin: import review cancellation leaves the empty dataset; a valid Unicode backup restores five pages and two ended sessions; a damaged-reference backup is rejected; reload preserves the current records; export produces a readable JSON file. The final web build shows the preview-storage disclosure and no browser console errors in those checks.
- Production web, Android Hermes, and iOS Hermes bundles compiled. The updated Android Expo Go JavaScript preview also compiled; its complete public download, SHA-256, manifest, and unchanged anonymous experience scope passed verification.
- EAS owner `pixbie`, project `a1c0e944-8419-4576-85ec-b27cc593a5aa`; Android application ID `com.pixbie.elsewhere`, version `0.2.0`, version code `3`. A managed Android signing key was created in the developer's Expo account.
- Internal APK build completed: [EAS build bdca76d4](https://expo.dev/accounts/pixbie/projects/elsewhere-focus/builds/bdca76d4-ecec-496d-ad0e-0a8514b4cb24). The final APK is 77,777,100 bytes, SHA-256 `051d18bedf7eda4e4650dd8b3ba79abe4e2ecb20dff5d35f63dfb9d16323452c`.
- Final APK inspection confirmed the package/version, `allowBackup=false`, `debuggable=false`, native libraries, and Hermes bytecode. Broad storage, overlay, biometric/fingerprint, and vibration permissions are absent. Declared permissions are `android.permission.INTERNET` and the app's non-exported receiver permission. APK signing-block structure is present; signatures were not independently verified cryptographically. No app code was executed by the inspection.
- The first diagnostic APK revealed unused library permissions; they were removed before the final build. Intermediate files are grouped under the workspace's `work/` directory. The final installer, phone QR, and transfer guide are in the adjacent `android-beta` deliverable folder.
- Physical Android installation, native folder picking, SecureStore/Expo Crypto behavior, lifecycle and screen-lock checks, reinstall/key-loss behavior, and assistive technology checks remain outstanding. App blocking and cloud sync remain unavailable. No store release was made.

The EAS source archive uses `.easignore` and excludes dependencies, Git internals, documentation, local environment files, and signing material. Build tooling/state/caches stay outside this repository under the original workspace's `work/` directory.

## Historical first build — 19 October 2026

## Completed

- React Native / Expo SDK 57 app project with the approved Bold editorial design.
- Full strict TypeScript check: passed.
- Automated domain and repository tests: 28 passed, 0 failed.
- Production web bundle: compiled successfully.
- iOS Hermes bytecode bundle: compiled successfully.
- Android Hermes bytecode bundle: compiled successfully.

## Browser interaction checks

The browser companion uses the same React Native screens and domain logic through React Native Web. Checks completed against the compiled app:

- First-use onboarding and Today screen.
- Create a 200-page reading goal, confirm five pages, and verify the total.
- Reload and verify the saved goal and progress remain.
- Run a real one-minute session through expiry; skip its optional check-in and verify progress stays at five pages.
- Start a 20-minute session at exactly 20:00, reload, and verify it resumes with the original deadline.
- End that session early, confirm the dialog, skip check-in, and verify progress remains unchanged.
- Explicitly clear the sample test data and return to a clean Today screen.
- 390px mobile visual inspection and a 320px horizontal-overflow check; document width remained 320px.
- Browser console: no error entries detected during these checks.

The saved preview image shows the clean app after test data removal.

## Android phone test setup

- Prepared an Expo Go local Wi-Fi development server and a QR/checklist in the adjacent `android-test` folder.
- Added `Start-Android.cmd` to restart the Expo Go server using existing dependencies.
- Expo Go must support SDK 57. The app dependencies match the SDK's native module versions.
- The user confirmed that the internet preview opens on their physical Android phone and reported that the app feels calming. Detailed device checks remain outstanding. Expo Go may keep the screen awake in development; manually lock it for deadline restoration testing.

## Internet preview — 20 October 2026

- The phone reported `ERR_CONNECTION_ABORTED` for the local Wi-Fi URL while the computer used the phone's hotspot.
- Replaced the rotating localhost.run preview with Expo's standard anonymous ngrok tunnel. Its helper, state, and configuration live under `work/tooling/expo-tunnel`; the old SSH tunnel was stopped.
- The public endpoint serves a fixed production Android JavaScript bundle, an Expo-compatible manifest, a launch page, and branding files. It does not expose Metro's development APIs or directory browsing.
- A fresh production Android JavaScript export without Hermes bytecode compiled successfully: 2,989,571 bytes, or 482,470 bytes with gzip. No app source or dependencies changed for that export.
- The current Expo/ngrok HTTPS launch page, Android manifest, and complete Android bundle download passed. The check completed in about six seconds. The transfer was 482,470 bytes with gzip; decompression restored the 2,989,571-byte JavaScript bundle and its SHA-256 matched the local export. The user subsequently confirmed the app opens on Android; detailed native behavior has not been verified.
- The current link, QR, and phone checklist are grouped in the adjacent `android-test` folder. Old local QR files were archived under `work/android-test-archive`.
- The internet preview's public URL comes from its active connection state; it is not hardcoded into the server or QR generator. The `android-test/Start-Internet-Preview.cmd` shortcut starts the manager or shows the existing preview's address and QR. `Start-Android.cmd` still starts the local Wi-Fi server only. The computer and preview process must remain online.

## Verification limits and remaining work

- At the historical 0.1 checkpoint, no signed iPhone IPA or Android APK was built. The later Android beta above uses EAS Build; this Windows environment has no Android SDK or macOS/Xcode.
- Beyond the user-confirmed Android launch, detailed native rendering, assistive technologies, OS lifecycle behavior, and standalone physical-device installation still need testing.
- App blocking is intentionally unavailable. The native restriction adapters and platform permission/entitlement validation are not implemented.
- No background notification or reminder feature is included.
- No account, cloud synchronization, public deployment, or app-store upload was created.
- Teen discovery, usability sessions, privacy/consent review for launch markets, and a pilot are still outstanding.

JavaScript/Hermes compilation verifies the bundles, not native device binaries or enforcement. See README.md for local launch and the next native build steps.
