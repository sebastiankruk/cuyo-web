# Android App (PWA and Offline APK)

Cuyo can be installed on Android in two ways, both running all 79 bundled levels
completely offline with zero backend dependency.

## Option 1: Install as a PWA (No Sideloading)

1. Open `https://pre-cuyo.kruk.me` (preview) or `https://cuyo.kruk.me`
   (production) in Chrome on Android.
2. Wait for the first load to complete so the service worker precaches the app
   shell, font, icons, and all 79 `.ld` level files.
3. Tap **Install App** on the main menu (or Chrome's menu → **Install app** /
   **Add to Home screen**).
4. Launch Cuyo from your home screen in standalone fullscreen mode.

## Option 2: Download the Offline Capacitor APK

Every release (`vX.Y.Z`) attaches a self-contained offline APK (`me.kruk.cuyo`)
built by `.github/workflows/release.yml`:

- **GitHub Releases:** Download `cuyo-vX.Y.Z-android-debug.apk` from
  `https://github.com/sebastiankruk/cuyo-web/releases`.
- Transfer it to your phone (or install over USB with `adb install -r`) and
  allow installing from your browser/file manager when prompted.

## Building the APK Locally

Requires Java 21 and the Android SDK (`ANDROID_HOME` pointing to an SDK with
`platforms;android-35` and `build-tools;35.0.0`):

```sh
make mobile-sync         # build dist/ and sync into android/
make mobile-android-apk  # outputs dist-android/cuyo-vX.Y.Z-android-debug.apk
make mobile-adb-install  # install to a connected Android device or emulator
```
