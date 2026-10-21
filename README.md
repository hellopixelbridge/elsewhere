# Elsewhere

A native-target iPhone and Android app built with React Native and Expo SDK 57. It uses the approved Bold editorial direction: cream, deep green, lime, confident typography, and native book-and-paper artwork. This is a first working build for development and testing.

## What works

- Personal numeric or open-ended goals, next actions, editing, pause/resume, and archiving.
- Explicit progress check-ins, corrections, removal, and a private history.
- Fifteen curated activity ideas across creating, learning, movement, connection, and rest.
- Preset or custom focus sessions from 1 to 180 minutes, early endings, and optional reflection.
- Session deadlines that restore after backgrounding or reopening; a timer never automatically advances a goal.
- Local persistence, save retries, guarded recovery, and explicit data reset.
- Native accessible controls, safe-area layout, scalable text, and static artwork.

**App blocking is unavailable in this build.** The interface says so. No native restriction, notification, parental-control, or Accessibility permission is requested. The app remains useful as a personal planner and focus timer.

## Run the app

Use Node.js 24 LTS and npm. From this project directory:

```sh
npm ci
npm start
```

Open the development QR code with an Expo Go installation compatible with SDK 57, on the same network as the computer. If Expo Go requires account sign-in, follow its normal setup. See [Expo environment setup](https://docs.expo.dev/get-started/set-up-your-environment/) and [Expo version compatibility](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

On this Codex Windows workspace, dependencies have already been installed. Double-click `Start-App.cmd` to start the local development server with the bundled Node runtime. The launcher does not download packages, change system settings, or sign into an account. Press `w` in the development terminal for the browser companion preview.

For an Android phone, double-click `Start-Android.cmd` and scan its QR inside Expo Go on the same Wi-Fi. This starts the local server in offline mode using existing dependencies. Expo Go must support SDK 57; Expo provides an [official compatible Android download](https://expo.dev/go?platform=android&device=true&sdkVersion=57). The surrounding outputs directory also contains an `android-test` folder with the current session QR and a short phone checklist. A new network address requires a fresh QR.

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
npm run export
```

The tests cover goal validation, honest progress, unit changes, duplicate session credit, deadline restoration, early endings, corrupted data, serialized writes, retries, and resets. See `BUILD_STATUS.md` for the checks actually completed in this environment. JavaScript/bundle compilation does not establish that a signed device binary has been built or tested.

## Native builds

Expo can generate native projects with `npx expo prebuild`. Local Android builds require the Android SDK; local iPhone builds require macOS/Xcode. `eas.json` includes internal preview and production profiles for a later authorized EAS build.

The bundle/application identifier `com.example.elsewhere` is a placeholder. Replace it with an identifier owned by the developer before signing or release. This project has not been associated with an Expo account or uploaded to a build service, TestFlight, Google Play, or the App Store.

References: [Expo local builds](https://docs.expo.dev/guides/local-app-overview/), [development builds](https://docs.expo.dev/develop/development-builds/introduction/).

## App protection next

`src/services/protection.ts` is an explicit unavailable capability adapter. Replace it only when a platform implementation has been verified on devices:

- iPhone: Family Controls authorization, Managed Settings shields, and Device Activity expiry; distribution entitlement and teen/family account behavior need validation.
- Android: a policy-compliant selected-app intervention with clear disclosure and consent; usage statistics alone cannot block apps.
- Both: essential access, early release, restart recovery, permission withdrawal, and reliable expiry.

Keep enforcement status separate from saved plans and goal progress. Do not replace the current honest status with a simulated “protected” state.

## Add more ideas

Add a record to `src/data/activities.ts`, with a new stable ID, title, first step, description, category, suggested duration, and icon name. Personal goals are separate local records, so extending the library does not overwrite them. Keep the list finite and ensure new ideas include varied energy, materials, and access needs.

## Local data

The repository stores data under one AsyncStorage key, `elsewhere.app.v1`. AsyncStorage is not encrypted by this app. Native OS sandbox protections apply, and the browser companion uses browser-local storage. Removing the app or clearing its storage can remove the data. There is no remote account or analytics backend.

If saved data cannot be read or validated, the app preserves its original bytes and blocks automatic overwrites. Users can retry or explicitly start fresh. Reset blocks mutations before waiting for storage so an expiring timer cannot re-save deleted data.

## Project layout

```text
App.tsx                  Navigation, integration, onboarding, settings
assets/                  Original app icon and editable vector mark
src/data/                Expandable curated activity library
src/domain/              Pure goal, progress, and session rules + tests
src/screens/             Native screens
src/services/            Local repository, persistence hook, protection adapter
src/ui/                  Palette, native components, book illustration
```

The repository tracks source, original assets, tests, configuration, the npm lockfile, and plans in `docs/`. Dependencies, caches, generated builds, local environment files, and signing credentials are ignored. Task downloads/caches and verification builds remain outside this repository in the original workspace's `work/` directory.

Teen interviews, usability testing, native permission testing, and a feasibility pilot remain required before public release. See the [research and product plan](docs/product-plan.md) and [security and backend plan](docs/security-backend-plan.md).
