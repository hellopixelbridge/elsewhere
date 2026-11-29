# Elsewhere

A native-target iPhone and Android app built with React Native and Expo SDK 57. It uses the approved Bold editorial direction: cream, deep green, lime, confident typography, and native book-and-paper artwork. Version **0.2.1** corrects an Android encryption bridge argument and shows when changes have been saved. Version 0.2.0 introduced portable backups and encrypted storage for standalone native builds. The current delivery target is an Android beta.

## What works

- Personal numeric or open-ended goals, next actions, editing, pause/resume, and archiving.
- Explicit progress check-ins, corrections, removal, and a private history.
- Fifteen curated activity ideas across creating, learning, movement, connection, and rest.
- Preset or custom focus sessions from 1 to 180 minutes, early endings, and optional reflection.
- Session deadlines that restore after backgrounding or reopening; a timer never automatically advances a goal.
- Local persistence, save retries, guarded recovery, and explicit data reset.
- Reviewed export/import of goals, check-ins, sessions, and reflections, with a 5 MiB backup-file limit.
- AES-256-GCM storage in standalone native builds, with an OS-protected key. Expo Go and browser previews intentionally retain unencrypted preview storage.
- Native accessible controls, safe-area layout, scalable text, and static artwork.

**App blocking is unavailable in this build.** The interface says so. No native restriction, notification, parental-control, or Accessibility permission is requested. The app remains useful as a personal planner and focus timer.

## Run the app

Use Node.js 24 LTS and npm. From this project directory:

```sh
npm ci
npm start
```

Open the development QR code with an Expo Go installation compatible with SDK 57, on the same network as the computer. If Expo Go requires account sign-in, follow its normal setup. See [Expo environment setup](https://docs.expo.dev/get-started/set-up-your-environment/) and [Expo version compatibility](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

On the original Codex Windows workspace, the current local dependency refresh is incomplete because the large Expo Core archive could not be downloaded reliably. Run `npm ci` successfully before using the local preview. The signed replacement is validated and built independently in EAS. `Start-App.cmd` starts the local development server using the bundled Node runtime when available, or Node on PATH. Its workspace cache paths are conveniences for that checkout. The launcher does not install missing dependencies, restart the internet preview, or sign into accounts. A fresh clone needs `npm ci` first. Press `w` in the development terminal for the browser companion preview.

For an Android phone on a reachable local network, `Start-Android.cmd` starts Expo Go development in offline mode using existing dependencies. Scan its QR inside a compatible Expo Go installation; Expo provides an [official SDK 57 Android download](https://expo.dev/go?platform=android&device=true&sdkVersion=57). A new network address requires a fresh QR. This launcher cannot make an unreachable hotspot/LAN address accessible to the phone.

The original Codex workspace includes a separate temporary internet preview in `../android-test/README.md`. That folder and its tunnel tooling are outside this repository and are not included when cloning it. The local launcher does not restart that tunnel, and the internet preview address expires.

```sh
npm run web        # Same React Native app through React Native Web
npm run android    # Requires an Android emulator/device setup
npm run ios        # iOS simulator requires macOS and Xcode
```

## Validate

```sh
npm run typecheck
npm test
npx expo-doctor@latest
npm run export
```

EAS builds run `npm run typecheck && npm test` in the post-install hook, against the dependencies installed from the lockfile. A failing check stops the build before APK compilation.

The tests cover domain rules, backup validation, Unicode limits, imported timer handling, serialized writes, durable replacement, migration failures, key loss, authenticated-encryption tampering, retries, and reset recovery. Encryption-wrapper tests use real Node AES-256-GCM; native bridge checks use mocked Expo modules. These do not verify real SecureStore, device-key behavior, or Expo Crypto on Android hardware. See `BUILD_STATUS.md` for the checks actually completed. TypeScript and JavaScript/Hermes compilation do not establish that a signed device binary has been built or tested.

## Native builds

The configured Android application ID and iOS bundle ID are `com.pixbie.elsewhere`. Android `versionCode` is `4`; the app version is `0.2.1`. The project belongs to Expo developer account `pixbie`, with EAS project ID `a1c0e944-8419-4576-85ec-b27cc593a5aa`. This developer build account is separate from the app: people using Elsewhere do not sign in or create an account.

The native launch screen uses the SDK 57 `expo-splash-screen` config plugin, with the original cream background and transparent mark. The obsolete top-level `splash` configuration was removed. It hides automatically when the app is ready; verify its appearance with a cold launch of a release APK. [Expo SDK 57 splash-screen configuration](https://docs.expo.dev/versions/v57.0.0/sdk/splash-screen/#configuration).

`eas.json` includes an internal `preview` profile that produces an Android APK. From this directory, use the normal EAS sign-in flow with an account authorized for this project:

```sh
npx eas-cli whoami
npx eas-cli login                 # If not already signed in to an authorized account
npx eas-cli build --platform android --profile preview
```

Follow EAS's normal signing prompts and protect the developer account and signing credentials. Do not commit access tokens or signing keys. The [internal Android beta build](https://expo.dev/accounts/pixbie/projects/elsewhere-focus/builds/04e19ad3-4b7f-499c-a7a0-95afb14c375f) completed on 21 October 2026. Its downloaded APK passed identity, backup/debug flags, and permission inspection. Native installation, encryption, and lifecycle behavior still require physical-device testing. See `BUILD_STATUS.md` for artifact details and verification limits. No Google Play, App Store, or TestFlight release was made.

Expo can also generate native projects with `npx expo prebuild`. Local Android builds require the Android SDK; local iPhone builds require macOS/Xcode.

References: [Expo internal distribution](https://docs.expo.dev/build/internal-distribution/), [local builds](https://docs.expo.dev/guides/local-app-overview/), [development builds](https://docs.expo.dev/develop/development-builds/introduction/).

## App protection next

`src/services/protection.ts` is an explicit unavailable capability adapter. Replace it only when a platform implementation has been verified on devices:

- iPhone: Family Controls authorization, Managed Settings shields, and Device Activity expiry; distribution entitlement and teen/family account behavior need validation.
- Android: a policy-compliant selected-app intervention with clear disclosure and consent; usage statistics alone cannot block apps.
- Both: essential access, early release, restart recovery, permission withdrawal, and reliable expiry.

Keep enforcement status separate from saved plans and goal progress. Do not replace the current honest status with a simulated “protected” state.

## Add more ideas

Add a record to `src/data/activities.ts`, with a new stable ID, title, first step, description, category, suggested duration, and icon name. Personal goals are separate local records, so extending the library does not overwrite them. Keep the list finite and ensure new ideas include varied energy, materials, and access needs.

## Local data

The repository uses one AsyncStorage key, `elsewhere.app.v1`. In standalone native builds its value is a versioned AES-256-GCM ciphertext envelope. Expo Crypto generates a 256-bit key and a fresh 12-byte nonce for each encryption; a 16-byte authentication tag and app-specific authenticated context protect the data. The key is stored separately in Expo SecureStore. The configuration requests `WHEN_UNLOCKED_THIS_DEVICE_ONLY` for iOS keychain accessibility; Android uses SecureStore's platform-backed protection. This is an encrypted serialized record, not a SQLite/SQLCipher database. [Expo Crypto](https://docs.expo.dev/versions/v57.0.0/sdk/crypto/), [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/).

Expo Go and browser previews intentionally keep their existing unencrypted local storage. Standalone storage does not fall back to plaintext if crypto or secure storage is unavailable. Valid legacy plaintext in a standalone app is migrated only after key persistence/readback and a verified encryption round trip. Unreadable records, failed authentication, and missing keys block ordinary saves and offer recovery.

Reset blocks mutations before waiting for deletion, so an expiring timer cannot re-save the old dataset. It removes the app record while retaining its protected key; a fresh dataset can replace an invalid retained key once no ciphertext remains. Reset is logical deletion, not forensic erasure. Key loss, app removal, or device changes may make data unavailable; keep a private portable backup. Encryption does not add a PIN/biometric app lock or protect data displayed on an unlocked or compromised device. There is no user-data backend, cloud account, synchronization, ads, or app analytics.

## Back up and move your progress

In Settings, choose **Export a backup**. The JSON file contains readable goals, check-ins, sessions, and reflections; it is **not encrypted**. Save it in a private place. Android uses the system folder picker and Storage Access Framework to create a new file in the chosen folder, without broad storage permissions. iOS opens the system share sheet; its completion does not prove the file was saved. The browser starts a local download. Confirm the file exists before relying on it.

**Import a backup** reads one file, checks its 5 MiB UTF-8 limit, format/version, every record, references, and supported fields, then shows the export date and record counts. Import replaces the whole local dataset; it does not merge. Finish any current session first, and export current data if you want to keep it. Nothing is replaced until confirmation, and imported state is shown only after its write succeeds. Timers from the backup are closed in history at a time bounded by their start, export time, and deadline; they never restart or create goal progress automatically.

To move existing Android test data into the standalone app:

1. Open the updated **0.2.0 Expo Go preview** in the same existing test experience. Confirm that your 0.1.0 goals and totals are still visible; do not clear or uninstall Expo Go first.
2. Export a backup from Settings and verify that the private JSON file was saved.
3. Install/open Elsewhere from the current APK and use Settings to import that file. Review the replacement summary before confirming.
4. Verify your goals, check-ins, and session history in the installed app. Keep the backup privately for recovery.

Expo Go, the browser companion, and the standalone APK have separate storage. Installing the APK does not automatically transfer the preview's records or its storage key.

## Project layout

```text
App.tsx                  Navigation, integration, onboarding, settings
assets/                  Original app icon and editable vector mark
src/data/                Expandable curated activity library
src/domain/              Pure goal, progress, and session rules + tests
src/screens/             Native screens
src/services/            Storage/encryption, backup files, persistence, protection adapter
src/ui/                  Palette, native components, book illustration
```

The repository tracks source, original assets, tests, configuration, the npm lockfile, and plans in `docs/`. Dependencies, caches, generated builds, local environment files, and signing credentials are ignored. Task downloads/caches and verification builds remain outside this repository in the original workspace's `work/` directory.

Teen interviews, usability testing, native permission testing, and a feasibility pilot remain required before public release. See the [research and product plan](docs/product-plan.md) and [security and backend plan](docs/security-backend-plan.md).
