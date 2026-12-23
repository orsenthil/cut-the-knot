---
id: "018"
title: Build Capacitor iOS and Android native apps
status: todo
owner:
claimedAt:
deps: ["010"]
offline: no
files:
  - mobile/**
verify: cd mobile && npm run sync:dry
---

Scaffold and build the native iOS and Android projects in `mobile/` per [mobile/README.md](../mobile/README.md):

1. Run `npm install`, `npm run sync:web`, `npm run add:android`, and `npm run add:ios` (on macOS/CI).
2. Generate native app icons and splash screens (`npm run assets`).
3. Add Firebase native configs (`mobile/android/app/google-services.json`, `mobile/ios/App/App/GoogleService-Info.plist`) and enable Sign in with Apple in Xcode.
4. Verify offline puzzle play, theme/status-bar sync, haptics, and Firebase sign-in on Android and iOS simulators/devices.

Completing this task unblocks task `019` (iOS Universal Links, Android App Links, and end-to-end native share verification).
