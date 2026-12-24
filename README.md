# Elsewhere

**Make room for what matters to you.**

Elsewhere is a local-first mobile app for choosing personal goals, planning small next steps, and using quiet focus sessions to make time for them. It is built with React Native and Expo for Android and iOS.

> **Project status:** The repository documents an Android beta (version 0.2.1). Physical-device verification of native storage and lifecycle behaviour is still outstanding. Elsewhere has not been released through Google Play or the Apple App Store.

## What it does

- Create personal goals with optional targets and next actions.
- Record, correct, and review progress check-ins.
- Browse a curated set of activity ideas across creating, learning, movement, connection, and rest.
- Start preset or custom focus sessions, end them early, and optionally reflect afterwards.
- Restore session deadlines after backgrounding or reopening; a timer does not automatically add goal progress.
- Export and import a portable backup of goals, check-ins, sessions, and reflections.

**App blocking is not implemented.** The app does not request native restriction, parental-control, notification, or Accessibility permissions, and it does not claim to block other apps.

## Project status and limitations

The current source includes the planning, progress, activity, session, local-storage, and backup flows described above. Automated tests cover domain rules, backup validation, persistence behaviour, recovery cases, and encryption-wrapper behaviour.

The following remain incomplete or require further verification:

- Real-device testing of native encryption, secure-key storage, lifecycle behaviour, and backup/restore.
- Accessibility testing with assistive technologies on physical devices.
- A signed, tested iOS distribution build.
- Teen-led research, usability testing, and the privacy/consent review required before a public release.
- Any app-blocking capability, cloud account, or synchronization feature.

JavaScript/Hermes compilation and mocked native-module tests do not prove that native behaviour works on every device.

## Technology

- React Native 0.86
- Expo SDK 57
- TypeScript
- AsyncStorage for the local record
- Expo Crypto and Expo SecureStore for standalone native storage protection
- React Native Web for the browser companion preview

## Getting started

### Requirements

- Node.js 24 LTS
- npm
- An Expo Go installation compatible with SDK 57 for the Expo Go workflow

### Install and start

Clone the repository, then run:

```sh
npm ci
npm start
```

Follow the Expo CLI instructions to open the project on a compatible device. The phone and development computer generally need to be able to reach each other over the network.

### Platform commands

```sh
npm run android    # Open the Android development target
npm run ios        # Open the iOS development target
npm run web        # Run the browser companion preview
npm run export     # Export bundles for all configured platforms
```

An Android emulator/device needs the relevant Android tooling. Running an iOS simulator or building locally for iOS requires macOS and Xcode. The browser companion uses the same React Native screens through React Native Web; its storage behaviour is not the same as a standalone native build.

## Checks

Run the project's checks before submitting a change:

```sh
npm run typecheck
npm test
npx expo-doctor@latest
```

The test suite includes domain and session rules, backup-file validation, Unicode limits, serialized writes, migration and recovery cases, and encryption-wrapper checks. Some native bridge checks use mocked Expo modules. They are not a substitute for testing the relevant behaviour on a physical Android or iOS device.

## Data and privacy

Elsewhere is currently local-only:

- There is no in-app user account, user-data backend, cloud synchronization, advertising SDK, or app analytics SDK.
- In standalone native builds, the app's serialized local record is protected with AES-256-GCM. Its encryption key is stored separately using Expo SecureStore.
- Expo Go and browser previews intentionally use unencrypted local preview storage.
- Exported backup files are readable JSON and are **not encrypted**. Keep them somewhere private.
- Import validates a backup and asks for confirmation before replacing the current local dataset; it does not merge records.
- Encryption does not protect information displayed on an unlocked or compromised device, and it does not add a PIN or biometric app lock.

Do not put real personal goals, reflections, backup files, credentials, or device-specific logs in issues, pull requests, screenshots, or test fixtures.

## Repository layout

```text
App.tsx                  App navigation and integration
assets/                  App artwork and visual assets
src/data/                Curated activity library
src/domain/              Goal, progress, and session rules
src/screens/              App screens
src/services/             Persistence, encryption, backup, and protection adapter
src/ui/                   Shared visual components and styling
docs/                     Product and technical plans
```

## Contributing

Bug reports, documentation improvements, and focused pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

Please do not publish credentials, private user data, or potentially exploitable security details in a public issue. Use GitHub's private vulnerability reporting for this repository if it is enabled; otherwise contact the maintainer privately through the repository owner's GitHub profile.

## License

This repository includes an [MIT License](LICENSE). The license applies to project material the copyright holder is entitled to license. Third-party dependencies and assets remain subject to their own licences and terms.
