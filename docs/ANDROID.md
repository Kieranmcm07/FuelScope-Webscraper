# FuelScope Android development and free installation

Stage 11.2 · 15 December 2026 · Developer build only

The public installation method is the [FuelScope web app](https://fuelscope-webscraper.pages.dev/). No store account, subscription, payment details, additional infrastructure or build service is needed. This local debug build is for personal testing only. Additional costs remain £0.

## Install the public PWA

Use **More → About FuelScope** for guidance in a browser. No prompt is opened automatically. Installed standalone windows and the Android package suppress this guidance. A separate browser tab cannot always tell that an app is installed.

- **Android** — Open the website in [Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid). In the menu choose Install and create shortcut → Install, Install app or Add to Home screen depending on version. Confirm and launch the home-screen icon.
- **iPhone** — Open in [Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/27/ios/27). Use Share → Add to Home Screen, enable Open as Web App where available, tap Add and launch the icon. There is no native iOS project.
- **Desktop** — Use the browser's install control if offered. [Chrome](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DDesktop) also has Cast, save and share → Install page as app.

The existing service worker keeps an explanatory offline fallback for web launches. Open sessions can retain prices with warnings. A fresh price search needs a connection. Save open work before choosing to refresh.

## Architecture and privacy

- `frontend/android` is a Capacitor 8 Android project. Its provisional ID is `uk.fuelscope.app`. Debug builds use **uk.fuelscope.app.debug**. Review ownership and availability before any release. A different application ID installs separately. A different WebView origin can also make existing local records inaccessible. Keep both stable after release.
- `frontend/capacitor.config.json` serves local files at `https://android.fuelscope.localhost`. There is no remote start URL. `npm run build:android` runs TypeScript and Vite in Android mode, targeting `dist-android`. `npm run sync:android` copies the assets and updates plugin bindings. The website still uses `npm run build` and `dist`. Native modules are dynamically loaded only by the packaged build. It skips PWA registration and web release checks.
- The Android build uses the official Capacitor core, Android and CLI 8.7.1, App 8.1.2 for Back and lifecycle, Geolocation 8.2.6 for one-shot fixes, Haptics 8.0.2 for opt-in taps and Share 8.0.3 for the share sheet. npm versions are locked. The Android location plugin depends on Google Play Services Location. Keep manual UK search available on unsupported devices.
- `src/platform.ts` and `src/android.ts` isolate the bridge. Back cancels a nested dialog, navigates panel history or minimises at the root. Resume goes through the existing visibility, online and refresh coalescing logic. App state is preserved across ordinary backgrounding. Android can reclaim a process, in which case unsaved forms and session-only journeys may be lost. Packaged assets start locally. Prices, station index, tiles and place searches still require the network. No offline price archive is added.
- The vector launcher, adaptive icon and splash reuse the existing FuelScope pin. Native insets, contained viewport, resize-on-keyboard and both orientations are enabled. All eight themes use the shared UI. Confirm platform bar contrast and cutout handling on hardware.
- Location permission is requested on use, including entry to Driving Mode. No background location, tracking, camera, contacts or broad file access. GPX stays in the existing local parser and worker. The Android system picker supplies selected files. Choose a local file. The custom `FuelScopeActions` plugin hands HTTPS links to Android, including Google Maps, and uses [Create document](https://developer.android.com/training/data-storage/shared/documents-files) with a local-only request for CSV, JSON and PNG saves. Shared station links use the public website. Sharing or opening directions sends the chosen data to the selected app.

### Transfer personal records deliberately

Android, Chrome and a PWA may use different storage. Nothing is imported silently. In the original installation open **More → Settings → Personal data → Prepare backup** and save the JSON locally. Keep a separate backup of the target installation. On the target choose **Import backup**, review the preview, use Merge where possible and confirm. Replace overwrites supported records. A successful import reloads the app. Close other tabs first. Do not use CSV for restoration. Backups are private unencrypted files, up to 4 MB for import. Keep them out of shared folders and cloud providers. Email management tokens, server subscriptions, precise fixes and GPX files are excluded.

The manifest disables [Android automatic backup](https://developer.android.com/identity/data/autobackup) and excludes app storage from cloud and device transfer rules. Verify manufacturer behaviour separately. Uninstalling or clearing storage can erase local records. Back up before changing debug keys or identifiers.

## Build on Windows

Use the project root containing `build-android.bat`. The CLI checks prerequisites without installing system software. No global Gradle installation is needed.

1. Install [Node.js LTS](https://nodejs.org/en/download) with npm if needed. Capacitor 8 requires Node 22 or later. The launcher also recognises the project's existing portable Node 22.23.5.
2. Install [Android Studio](https://developer.android.com/studio) Otter 2025.2.1 or newer. A shortcut alone does not establish an installation. See [Capacitor 8 setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup) and the [version requirements](https://capacitorjs.com/docs/updating/8-0). No emulator is required for a build.
3. From the welcome screen choose **More Actions → SDK Manager**, or **Tools → SDK Manager** inside Studio. Note the SDK location. In SDK Platforms install **Android 16, API 36**. Under SDK Tools enable **Show Package Details** and select **Android SDK Build-Tools 35.0.0** and **Android SDK Platform-Tools**. Review licences yourself. Keep other installed platforms. API 37 alone does not supply the API 36 compile target. Minimum Android API 24, target and compile API 36, [Android Gradle Plugin 8.13.0](https://developer.android.com/build/releases/agp-8-13-0-release-notes) and Gradle 8.14.3.
4. Use **JDK 21**. The launcher validates the compiler version in `JAVA_HOME`, then searches common Temurin and other JDK locations, Studio and the command path. It skips incompatible Java 8 and 25 installations. The selected directory is printed and used only for this build. If none is found, extract the free [Temurin 21 JDK](https://adoptium.net/temurin/releases/?version=21&os=windows&arch=x64&package=jdk) so that `%USERPROFILE%\.jdks\fuelscope-21\bin\javac.exe` exists. Choose that JDK for Gradle in Studio too.
5. In Command Prompt at the repository root run the check first. If the SDK is outside its default folder, set `ANDROID_HOME` in that window to your SDK path.

```bat
build-android.bat --check
build-android.bat
```

Confirm **Y** only when ready for local package and Gradle downloads and use of the local debug key (created if missing). The launcher checks tools, installs locked npm packages if the Capacitor CLI is missing, builds, syncs and runs `assembleDebug`. With a previously used checkout run `npm ci` from `frontend` when the lockfile changes. Keep debug keys on the developer machine. No production signing credential is needed. The wrapper download has a pinned SHA-256. Success should produce

```text
frontend\android\app\build\outputs\apk\debug\app-debug.apk
```

Always check the current build result. To use Studio, sync the web assets first and open **frontend/android**. Run local JVM tests with `gradlew.bat testDebugUnitTest` inside that folder. The device test in `app/src/androidTest` requires separate approval because it installs test software.

### Samsung personal testing

The Stage 11.2 debug APK was built at `frontend\android\app\build\outputs\apk\debug\app-debug.apk`. Its package ID and signing certificate match the previous local APK. Version code increased from 1 to 2 (`1.1-debug`). Keep the existing debug keystore private and intact, normally at `%USERPROFILE%\.android\debug.keystore`. A newly generated key cannot update this installation.

1. In the existing app use **More → Settings → Personal data → Prepare backup**. Keep the file private. Leave the app installed and preserve its storage.
2. Copy the trusted APK to the phone's Downloads folder over USB using File transfer. Open **My Files → Downloads**, select the new APK and choose **Update**. Grant per-source permission only if permitted and revoke it afterwards. Never distribute the debug package.
3. If Android blocks installation or offers a separate install unexpectedly, stop and check the APK, package and signer. Do not uninstall, clear storage or disable device protections. After updating, check your Garage, favourites and settings.

### Sound and vibration checks

Configure the APK and installed PWA separately. Both features remain opt-in. While parked, check phone media volume, Bluetooth output, Do Not Disturb and system touch vibration first.

- In **More → Settings → Sounds**, enable **Enable sounds** and **Interaction sounds**, set a non-zero volume and tap **Apply sounds**. Notification sounds and the welcome cue remain separate choices. An explicit preview can play even with automatic sound off.
- In **Touch feedback**, use **Test vibration**. Enable automatic vibration if desired. Choose interactions and confirmations/warnings separately. Subtle, Medium and Stronger request 18, 32 and 48 ms pulses. Hardware and Android control the actual strength. These changes save immediately. Unsupported browsers omit these controls.
- Expand **Sounds → Feedback diagnostics**. Use **Test sound** and **Test vibration** where available. **Copy local diagnostics** copies the platform, preferences, audio activation and recovery state, last requests, errors and available media volume information to the clipboard. No automatic upload or user records. Reopen the panel after changing device volume. An API accepting a request cannot prove physical output.

The original activation path relied on pointer-down. [User activation](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/User_activation) differs for mouse and touch. Web Audio now unlocks on mouse-down, touch/pen release, keyboard and trusted click fallback. [Chrome autoplay restrictions](https://developer.chrome.com/blog/autoplay/) still apply. Expired cues, inactive sessions and suspended contexts are handled without replay on resume. No second audio engine or change to system volume or audio focus.

Browser vibration uses [sticky activation and the API result](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate). Native requests no longer depend on browser activation. Android 13+ uses a system touch pulse and earlier versions use [Capacitor Haptics](https://capacitorjs.com/docs/v8/apis/haptics) after checking device support and touch settings. [Android haptic restrictions](https://developer.android.com/develop/ui/views/haptics/haptics-apis) and browser policies can still prevent output.

## Integration and release order

**Oracle** requires no update, migration or restart. The owner confirmed HTTPS access and the existing exact origins `https://fuelscope-webscraper.pages.dev` and `https://android.fuelscope.localhost`. Leave this allowlist intact. Only the existing backend collector talks to Fuel Finder.

**Cloudflare Pages** — For the new browser and PWA feedback behaviour use the existing `frontend` project root, Node 22+, `npm ci && npm run build`, output `dist`, and unchanged public API environment. Never publish `dist-android` or an APK as the Pages build. Website deployment is independent of the Android configuration. Packaged UI changes require rebuilding, syncing and installing a new APK.

## Distribution review · 15 December 2026

- The PWA remains the public £0 option. A personal local build is free. [Android developer verification guidance](https://developer.android.com/developer-verification/guides) distinguishes developer testing, including ADB, from public distribution. No ADB install was performed.
- [Android's verification schedule](https://developer.android.com/developer-verification) began on 30 September 2026 for participating stores on certified Android 8+ devices in Brazil, Indonesia, Singapore and Thailand. Broader global rollout is planned for 2027. This does not establish a UK deadline or guarantee future unrestricted direct installs. Check current rules and device policy before distributing.
- [Limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution) currently allows up to 50 explicitly authorised devices. It is free but requires a Google account with two-step verification, contact email, a linked Google payments profile, package registration and device authorisation. No government ID is listed for this path. Deferred under the no-payment-details policy. No account was created.
- [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) can host release assets under 2 GiB each. [Website distribution](https://developer.android.com/distribute/marketing-tools/alternative-distribution) is technically possible within existing free hosting limits. Neither channel removes verification, trust or signing requirements. Neither was enabled. If ever approved, publish only reviewed release builds with a checksum, version and trusted download source.
- [Android signing](https://developer.android.com/studio/publish/app-signing) requires protecting the release key and using a compatible signer, stable ID and increasing version code for updates. No release keys were created. Do not rely on seamless upgrades from a debug package.
- [F-Droid](https://f-droid.org/en/docs/Inclusion_Policy/) requires suitable free software licensing and dependencies. Source and asset rights need review and the current location stack depends on Google Play Services. Eligibility is unconfirmed. No submission, paid developer programme, iOS native project or paid hosting is planned.

## Outstanding real-device checklist

The owner confirmed launcher, splash, launch, map, live stations, location, More, Android Back, AMOLED and reopening on the original Samsung build. The new build and updated PWA still need real-device acceptance.

- Test the first tap after launch, navigation, panel close, fuel switch, markers, favourite, vehicle save and a confirmation. Check rapid taps, cancelled gestures, typing and map drags for stray feedback. Test each duration and toggle each feedback category off and on.
- Switch apps, lock/unlock, then tap again. Check for silence on return until interaction, reliable next-tap output and no delayed burst. Repeat in aeroplane mode and after reconnecting. Check an open form and restart to verify saved settings. If playback fails, copy local diagnostics immediately and record what you actually heard or felt.
- Check system bars, cutouts, gesture and three-button navigation, portrait and landscape, keyboard resize, large text, modal scrolling, map controls, all themes and Back behaviour.
- Deny and allow approximate and precise foreground location, check manual fallback, then verify no tracking after leaving Driving Mode.
- Use disposable records to check backup merge, replace confirmation, cancellation, CSV and image saves, share sheet, Maps and GPX file selection. Check process recreation and same-key update with saved data.
- On an iPhone verify Safari installation, standalone launch, offline fallback, keyboard and return from background.
