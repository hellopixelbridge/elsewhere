# Contributing to Elsewhere

Thank you for considering a contribution.

Elsewhere is an early-stage, local-first mobile app. Contributions should improve the existing planning and focus experience without overstating features or privacy guarantees.

## Before you start

1. Check the README and the relevant files in `docs/` to understand the current implementation and its known limitations.
2. Search existing issues and pull requests before opening a new one.
3. For a substantial feature or architectural change, open an issue first so the scope and trade-offs can be discussed.

Please do not assume that a planned feature is already implemented. In particular, app blocking, notifications, accounts, cloud synchronization, and native restriction controls are not currently available.

## Development setup

Requirements:

- Node.js 24 LTS
- npm
- Expo Go compatible with SDK 57, or the relevant native development environment

Set up the project:

```sh
npm ci
npm start
```

Useful commands:

```sh
npm run typecheck
npm test
npx expo-doctor@latest
npm run web
npm run android
npm run ios
```

The iOS simulator and local iOS builds require macOS and Xcode. Android testing requires a suitable Android emulator or physical device.

## Contribution guidelines

### Keep changes focused

- Prefer small, reviewable pull requests with one clear purpose.
- Preserve existing working behaviour unless the issue specifically calls for a change.
- Avoid adding a dependency when the existing platform or code can meet the requirement.
- Update relevant documentation when behaviour, setup, limitations, or data handling changes.

### Protect user privacy

- Do not add collection of contacts, messages, social-media credentials, precise location, or screen content.
- Do not send goals, progress entries, reflections, or app selections to a remote service without a separately reviewed design and explicit user-facing explanation.
- Never commit real user data, exported backups, secrets, access tokens, signing keys, or personal device logs.
- Use synthetic data in tests, screenshots, and examples.

### Be accurate about platform behaviour

- Do not present a timer as proof that another app is blocked.
- Do not display a “protected” state unless the platform has actually confirmed the protection state.
- Keep essential access, early release, permission withdrawal, and recovery paths clear when working on any future restriction feature.
- A mocked native-module test is not proof of physical-device behaviour. State which devices and OS versions were actually tested.

### Accessibility and interface quality

- Preserve screen-reader labels and accessible control behaviour.
- Respect text scaling, safe areas, and reduced-motion preferences.
- Keep language supportive and non-judgmental. Rest is a valid activity; avoid guilt, streak pressure, or claims that a person has failed.
- Test narrow screens and longer text when changing layouts.

## Tests and pull requests

Before submitting, run:

```sh
npm run typecheck
npm test
npx expo-doctor@latest
```

In your pull request, include:

- The problem being addressed and why the change is needed.
- A concise summary of what changed.
- The commands you ran and their results.
- The platform, OS version, and device/emulator used for any manual testing.
- Known limitations or follow-up work.
- Screenshots or a short recording for visible UI changes, using synthetic data only.

If a check could not be run, say so rather than implying it passed.

## Reporting security issues

Please do not report exploitable vulnerabilities, credentials, or private user data in a public issue. Use GitHub's private vulnerability reporting for this repository if enabled; otherwise contact the maintainer privately through the repository owner's GitHub profile.

## Licence

By submitting a contribution, you agree that your contribution may be distributed under the repository's MIT License, provided you have the right to submit it. Do not include material copied from another project unless its licence permits that use and the required notices are preserved.
