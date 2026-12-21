# coolmaths Mobile Apps (iOS & Android via Capacitor)

This isolated workspace wraps the zero-build static **coolmaths** web app into native **iOS** and **Android** apps using [Capacitor](https://capacitorjs.com/). All 1,276+ puzzles and demos are bundled locally into `mobile/www/` so learners can play **100% offline out of the box**.

## Prerequisites

- **Node.js 20+**
- **Android:** Android Studio + Android SDK (works on Linux, macOS, or Windows)
- **iOS:** macOS + Xcode 15+ + CocoaPods (or macOS CI)

## 1. Install & Scaffold Native Projects

```sh
cd mobile
npm install
npm run sync:web
npm run add:android
npm run add:ios        # macOS only (or run on macOS CI)
npm run sync
```

## 2. Generate App Icons & Splash Screens

Copy `../assets/icons/icon-512.png` to `mobile/resources/icon.png` (and `../assets/icons/icon-maskable-512.png` to `mobile/resources/icon-foreground.png`), then run:

```sh
npm run assets
```

## 3. Configure Firebase Native Auth (Google, GitHub, Sign in with Apple)

The web app's [assets/auth.js](../assets/auth.js) automatically detects Capacitor and routes sign-in through `@capacitor-firebase/authentication`, syncing to the same Firestore `users/{uid}` study record.

- **Android:** Download `google-services.json` from the Firebase Console for package `ai.coolmaths.app` and place it in `mobile/android/app/google-services.json`. Add your SHA-1 / SHA-256 signing fingerprints in Firebase Console for Google Sign-In.
- **iOS:** Download `GoogleService-Info.plist` for bundle ID `ai.coolmaths.app` and add it to `mobile/ios/App/App/` in Xcode. Enable the **Sign in with Apple** capability in Xcode (Signing & Capabilities → `+ Capability` → Sign in with Apple) and enable the Apple provider in Firebase Auth.

## 4. Run & Build

```sh
# Sync latest web changes into both native apps
npm run sync

# Open in Android Studio or Xcode
npm run android
npm run ios
```

## 5. App Store & Google Play Checklist

- **Android (Google Play):** Build a signed `.aab` (`Build → Generate Signed App Bundle` in Android Studio), verify the Data Safety form matches [privacy/index.html](../privacy/index.html), and upload to Google Play Console.
- **iOS (Apple App Store):**
  - Sign in with Apple is automatically displayed on iOS (`html.platform-ios` in `profile/index.html`) to satisfy Guideline 4.8.
  - All 1,276+ puzzles run locally offline with native safe areas, status bar theme sync, subtle Taptic haptics, native Share Sheet, and 3-tab mobile navigation (Guideline 4.2).
  - Archive & upload via Xcode Organizer to App Store Connect.
