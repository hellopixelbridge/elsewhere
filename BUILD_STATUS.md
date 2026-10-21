# Build status — 19 October 2026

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

- No signed iPhone IPA or Android APK was built. This Windows environment has no Android SDK or macOS/Xcode.
- Beyond the user-confirmed Android launch, detailed native rendering, assistive technologies, OS lifecycle behavior, and standalone physical-device installation still need testing.
- App blocking is intentionally unavailable. The native restriction adapters and platform permission/entitlement validation are not implemented.
- No background notification or reminder feature is included.
- No account, cloud synchronization, public deployment, or app-store upload was created.
- Teen discovery, usability sessions, privacy/consent review for launch markets, and a pilot are still outstanding.

JavaScript/Hermes compilation verifies the bundles, not native device binaries or enforcement. See README.md for local launch and the next native build steps.
