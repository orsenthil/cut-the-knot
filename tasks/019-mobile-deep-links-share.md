---
id: "019"
title: Mobile deep linking and native share verification
status: todo
owner:
claimedAt:
deps: ["018"]
offline: no
files:
  - .well-known/**
  - assets/native.js
  - mobile/**
verify: node tasks/next.mjs --check
---

The web and Capacitor JS layers for sharing and deep linking are already wired up (`assets/site.js` shares canonical `https://coolmaths.ai/<slug>/` links through `@capacitor/share` when running natively, and `assets/native.js` listens to `App.addListener("appUrlOpen", ...)` to open the shared puzzle inside the app).

Once the native iOS and Android projects exist (task `018`), finish the native OS wiring so shared `https://coolmaths.ai/<slug>/` links open directly into the installed mobile app (and fall back to the web app when not installed):

1. **iOS Universal Links:**
   - Publish `/.well-known/apple-app-site-association` on `coolmaths.ai` mapping `applinks` for `<TEAM_ID>.ai.coolmaths.app` to `/*` (excluding `/signin/*` if needed).
   - Enable the **Associated Domains** capability in Xcode (`applinks:coolmaths.ai`).
2. **Android App Links:**
   - Publish `/.well-known/assetlinks.json` on `coolmaths.ai` with the Play App Signing / release SHA-256 certificate fingerprint for `ai.coolmaths.app`.
   - Add an `autoVerify="true"` `VIEW` intent filter for `https://coolmaths.ai` in `mobile/android/app/src/main/AndroidManifest.xml`.
3. **Device verification:**
   - Tap **Share** on a game page in both the iOS and Android apps and confirm the native share sheet shares `https://coolmaths.ai/<slug>/` with the marketing preview text.
   - Tap that shared link from Messages, WhatsApp, and X/Twitter on iOS and Android and confirm it launches the native coolmaths app straight into that puzzle via `appUrlOpen`.
