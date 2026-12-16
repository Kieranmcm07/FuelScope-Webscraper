# FuelScope Android development and free installation

Stage 11.5 · 16 December 2026 · 1.3.0 (6) prepared locally

The public installation method is the [FuelScope web app](https://fuelscope-webscraper.pages.dev/). No store account, subscription, payment details, additional infrastructure or build service is needed. This local debug build is for personal testing only. Additional costs remain £0.

## 1.3.0 handover

Use the [release notes and screenshots](RELEASE_1.3.0.md) for the owner review. Code 6 was built locally with update support enabled for the release variant. The debug APK and update-enabled unsigned intermediate are separate. Neither is a public update. From a CMD window at the repository root, the owner can use the following sequence **only if the intermediate still matches the reviewed build**.

```bat
build-release.bat --check
build-release.bat --retry-sign
build-release.bat --verify
```

For the local 16 December unsigned intermediate, SHA-256 was `45fa7481b8770681b52a5a2f26ad478a2a3a3ab6d972afed26fca53285d64fe3`. Rebuilding or signing changes the bytes. Use only the verified signed checksum for publication.

Stop after any error. Compare the unsigned digest against the reviewed file and confirm the certificate fingerprint from your independent record. If any code, assets, version, build settings or output changed, substitute `build-release.bat --with-updates` for the middle command to rebuild. Choose one signing path. See [preparing an update-enabled release](#preparing-an-update-enabled-release) for approvals, verification and publication. A different signing key cannot upgrade the installed app.

## Stage 11.5 Samsung checks

The owner already has the production identity for `uk.fuelscope.app`. **Do not generate another key, uninstall your current release or clear its data.** Debug is a separate app. The [owner release workflow](#preparing-an-update-enabled-release) uses the existing permanent key.

1. On 1.2.2 confirm **More → About FuelScope → Software updates** shows release code 5 and a working check control. If it was built without update support, use a verified same-signer APK via the normal Android installer. Record Garage, spending, favourites, alerts and preferences before testing. Use **Prepare backup** and verify the private JSON file outside app storage.
2. After separate publication approval, verify 1.2.2 discovers 1.3.0 (6) via the signed manifest. Check notes, size, cancellation, progress and normal Android approval. Expect **Update**. Stop on any security block or uninstall request. Verify code 6 after reopening, no repeat offer, and unchanged records. Use the restore preview only if necessary.
3. While parked, test the map, Driving Mode and Journey Planner with **approximate** access. Check the explanation and estimated ± metres. The shortcut opens this app's Android App info. Choose **Permissions → Location**. Precise access is optional. Return and request location again. Check **Refresh location** with precise access, denied permission, Location switched off and a poor signal. Verify manual postcode entry still works. Permission changes can restart Android apps, so save work first.
4. Compare with the PWA at the same location. A permission grant and the uncertainty of a particular reading are distinct. Android requests high accuracy with fine permission and balanced accuracy with coarse-only permission. Browsers start balanced. At most one refinement is made for a weak (>250 m) or unusable fix, or a failed initial browser reading. Coarse-only access skips refinement. Readings older than 30 seconds, future timestamps and uncertainty outside (0, 2,000] metres are rejected. Driving Mode's provisional in-memory fix also requires ≤500 m uncertainty and a suitable grant. No continuous tracking. See [Android permission choices](https://developer.android.com/develop/sensors-and-location/location/permissions/runtime) and [Capacitor Geolocation](https://capacitorjs.com/docs/v8/apis/geolocation).
5. Open **Settings → Sounds → Advanced · Feedback diagnostics** after locating. Check access at last check, accuracy, request time, connectivity and first content paint where available. Network status is the device's signal, not a server health check. Copying the fixed fields excludes coordinates, private records and identifiers. Nothing is uploaded automatically.
6. Load two fuels for the same search, switch offline, return to each and check the warning and original timestamp. A different search must not inherit those prices. Reconnect and check price refresh and tile recovery. Only the last successful search per fuel is held in memory. Closing the process clears these snapshots. Leave an unsaved form open during an ordinary lock/unlock and check it survives. Test the remaining hardware items below, especially system bars, keyboard, navigation, sound and haptics.
7. Save an Android backup and confirm its local date in Personal data and Software updates. Cancel another save and verify the date stays unchanged. This is a picker success timestamp and cannot prove the file still exists. Browser downloads have no confirmed save date.
8. In 1.3.0 try **More → Settings → Sounds → Preview sounds** on the speaker and headphones. Compare click, selector, price drop, update, warning and error at modest volume. Check rapid taps, mute, optional welcome, screen lock, resume, PWA playback and vibration. Scrolling, typing and dragging the map should stay silent.
9. Check **My Garage → Fuel spending & savings**, **Fuel Market Centre → Price history**, **Help & About → Software updates** and Back. Check large text, keyboard, landscape, navigation bars, cutouts, splash and reduced motion. Confirm the backup preview still works without replacing any records.

## Install the public PWA

Use **More → Help & About** for guidance in a browser. No prompt is opened automatically. Installed standalone windows and the Android package suppress this guidance. A separate browser tab cannot always tell that an app is installed.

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

The Stage 11.5 debug APK was built at `frontend\android\app\build\outputs\apk\debug\app-debug.apk`. It uses `uk.fuelscope.app.debug`, code 6 (`1.3.0-debug`). It cannot update the production app. The following debug steps apply only to an existing debug installation. Keep the existing debug keystore private and intact, normally at `%USERPROFILE%\.android\debug.keystore`. A newly generated key cannot update this installation.

1. In the existing app use **More → Settings → Personal data → Prepare backup**. Keep the file private. Leave the app installed and preserve its storage.
2. Copy the trusted APK to the phone's Downloads folder over USB using File transfer. Open **My Files → Downloads**, select the new APK and choose **Update**. Grant per-source permission only if permitted and revoke it afterwards. Never distribute the debug package.
3. If Android blocks installation or offers a separate install unexpectedly, stop and check the APK, package and signer. Do not uninstall, clear storage or disable device protections. After updating, check your Garage, favourites and settings.

### Sound and vibration checks

Configure the APK and installed PWA separately. Both features remain opt-in. While parked, check phone media volume, Bluetooth output, Do Not Disturb and system touch vibration first.

- In **More → Settings → Sounds**, enable **Enable sounds** and **Interaction sounds**, set a non-zero volume and tap **Apply sounds**. Notification sounds and the welcome cue remain separate choices. Expand **Preview sounds** to audition all 19 actions, even with automatic sound off. Set volume above zero. The 13 [credited clips](../frontend/src/audio/AUDIO_CREDITS.md) ship in the APK and load from the site itself on the web. Welcome is off by default. No oscillator or remote audio service is used.
- In **Vibration**, use **Test vibration**. Enable automatic vibration if desired. Choose interactions and confirmations/warnings separately. Subtle, Medium and Stronger request 18, 32 and 48 ms pulses. Hardware and Android control the actual strength. These changes save immediately. Unsupported browsers omit these controls.
- Expand **Sounds → Advanced · Feedback diagnostics**. Use **Test sound** and **Test vibration** where available. **Copy local diagnostics** copies the platform, preferences, audio activation and recovery state, last requests, errors and available media volume information to the clipboard. No automatic upload or user records. Reopen the panel after changing device volume. An API accepting a request cannot prove physical output.

The original activation path relied on pointer-down. [User activation](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/User_activation) differs for mouse and touch. Web Audio now unlocks on mouse-down, touch/pen release, keyboard and trusted click fallback. [Chrome autoplay restrictions](https://developer.chrome.com/blog/autoplay/) still apply. Expired cues, inactive sessions and suspended contexts are handled without replay on resume. No second audio engine or change to system volume or audio focus.

Browser vibration uses [sticky activation and the API result](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate). Native requests no longer depend on browser activation. Android 13+ uses a system touch pulse and earlier versions use [Capacitor Haptics](https://capacitorjs.com/docs/v8/apis/haptics) after checking device support and touch settings. [Android haptic restrictions](https://developer.android.com/develop/ui/views/haptics/haptics-apis) and browser policies can still prevent output.

## Release signing and updates · Stage 11.5

**Local preparation only.** The owner signed and installed 1.2.1 (4). No production signing of 1.3.0, release key access, publication or store registration occurred in Stage 11.5. The debug build is for development. The APK in `frontend\android\app\build\outputs\apk\release\app-release-unsigned.apk` is an intermediate build. Never install or distribute it. The PWA remains the general public option at £0.

### Play Protect

The owner's warning matches Google's [Uncommon wording](https://developers.google.com/android/play-protect/warning-strings). It does not establish the underlying assessment of this particular file. Release signing establishes continuity for updates. It cannot guarantee approval or remove warnings. Leave Play Protect, Auto Blocker and platform policies intact. Stop on a block and use the PWA.

Follow Google's [developer guidance](https://developers.google.com/android/play-protect/warning-dev-guidance). Record the exact warning, package, version, APK SHA-256 and signer fingerprint. Review permissions, SDKs, dependency results, privacy, ZIP structure and signatures. If the developer believes the warning is incorrect after that review, use **Appeal Play Protect Warning Status → File a Play Protect appeal** on that page. Provide only the requested build evidence through Google's official form after owner approval. Never send a keystore, password or personal backup. A Play Store removal has a separate process.

The local release targets SDK 36, minimum 24. The launcher activity is exported. AndroidX's profile receiver requires the system DUMP permission. File and startup providers and the Google API activity are private. Backup and transfer exclusions, HTTPS-only packaged origin, mixed-content protection and release WebView debugging defaults remain in place. Existing plugins handle lifecycle, one-shot location, haptics, sharing and local actions. No background location or broad storage permission. Only the optional update-enabled release requests package installation and adds a private receiver.

### First permanent key · owner only

**Historical setup. Skip this section for the existing FuelScope release.**

1. Confirm ownership of `uk.fuelscope.app`, the repository and the intended distribution channel. Search your secure backups for an existing key first. If one exists, restore that identity. **Losing the key or password may permanently prevent compatible updates.**
2. Use a private Windows account, a trusted checkout and a local, access-controlled user profile outside the repository and cloud sync. Start Command Prompt at the project root. Run `build-android.bat --check`. With the owner's explicit approval only, run `build-release.bat --create-key` and type `CREATE PERMANENT KEY` to confirm. If a signing directory exists the action stops. Never remove it to get past this check.
3. Enter a long unique password privately when prompted by keytool. Repeat it when prompted to verify the certificate. No password belongs in a command, environment variable, Gradle property, ticket or chat. The launcher creates a 3072-bit RSA PKCS#12 key with alias `fuelscope` and a public certificate fingerprint file in `%USERPROFILE%\.fuelscope\signing\`. If creation stops partway, preserve those files. Inspect with `keytool -list -v -keystore "%USERPROFILE%\.fuelscope\signing\release.p12" -alias fuelscope` from a JDK 21 terminal before proceeding. Never generate another key to repair a missing fingerprint.
4. Keep two tested, encrypted offline copies of the folder in separate secure locations. Store the password separately. Record the public SHA-256 fingerprint independently and compare it to the restored certificate before each release. Never upload the signing folder to GitHub, Cloudflare, Oracle or a review archive. Keep the debug key separate.

### Preparing an update-enabled release

Run each command separately in Command Prompt from the project root. Finish the permanent-key procedure above only after owner approval. Use the approved computer and JDK 21. Confirm that the trusted public repo, Android distribution rules and intended release ID are still appropriate before building.

1. Review `frontend/android/version.properties`. This checkout specifies `versionName=1.3.0` and `versionCode=6`. Confirm code 6 is still unused. Check your offline release log and GitHub first. Keep `enableUpdates=false` in Git. The launcher requests approval for each update-capable build. The no-argument launcher produces a manual-only build that cannot check for updates.
2. Run `build-release.bat --check`. This checks tools and signing files. Actual key ownership is checked after password entry. If files are missing, follow the first-key or restoration procedure. Never regenerate a previously used key.
3. Run `build-release.bat --with-updates`. Review the repository, package and intended distribution and type `ENABLE UPDATES` only if approved. This sets a Gradle property for one build. Debug never receives the installer permission. Before signing, verify `uk.fuelscope.app`, the code, update support and the public certificate fingerprint against your independent offline record. Stop on any discrepancy. To approve signing, type `SIGN RELEASE`, supply the intended date (YYYY-MM-DD), a single line of public notes and the hidden password. The launcher unlocks the key once in memory, clears the password buffer and signs with the Android SDK library. No password is forwarded to another process. No upload, installation or publication occurs.
4. Run `build-release.bat --verify` before publishing and before changing the version again. It reads the public fingerprint and independently verifies the completed folder, including the APK certificate from [apksigner](https://developer.android.com/tools/apksigner), ID, non-debuggable flag, version, SDKs, installer permission, signed manifest, size and checksum file. It refuses unsigned, extra, inconsistent or manual-only assets. Verification does not sign anything.
5. For code 6, use only `frontend\android\app\build\verified-apks\verified-6\` and its exact three files, `FuelScope-6.apk`, `FuelScope-6.apk.sha256` and `fuelscope-release.txt`. Keep a private offline copy of verified artifacts, tag, code, fingerprint and digest outside the build tree before cleaning or upgrading. The launcher refuses equal or higher local verified codes, but cannot see deleted outputs or independently published builds. Never upload the project directory, staging folders, signing folder or debug APK.

### Retry after a signing failure

If your update-enabled build finished compiling and you still trust that unchanged build, run `build-release.bat --retry-sign` from the repository root. This skips the frontend build, Capacitor sync and Gradle. Check the printed unsigned APK hash, package, version and independent certificate fingerprint before signing. Confirm `ENABLE UPDATES` and `SIGN RELEASE` only when satisfied. Enter the date and notes again, then use the hidden password prompt. A blank password cancels. Run `build-release.bat --verify` on success.

If the unsigned APK or generated update configuration is missing, inconsistent or out of date, rebuild with `build-release.bat --with-updates`. Preserve the existing key. Never distribute anything in an `unverified-*` folder. For troubleshooting, share only the operation and exception type. Keep passwords and private keys local.

### Release source and trust

The Git remote `Kieranmcm07/FuelScope` resolved through GitHub to public repository [Kieranmcm07/FuelScope-Webscraper](https://github.com/Kieranmcm07/FuelScope-Webscraper) (ID 1471014363). Reconfirm ownership, visibility, distribution rules and the asset redirect path before any publication. A published APK is public. No token or private fallback is supported. With separate publication approval, use a stable GitHub release tagged `android-v6` for code 6. Attach exactly the verified three files, substituting the code in the tag and APK name for future releases. The [latest release asset](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases) must resolve to `releases/latest/download/fuelscope-release.txt`. An unrelated latest release or changed GitHub CDN path can prevent checking. Do not relax host checks to address this.

The canonical LF-delimited UTF-8 manifest includes schema 1, package, channel, version, exact tagged URL, size, SHA-256, minimum SDK, date and notes. The final line signs all preceding bytes with SHA256withRSA. Never reformat it. Android verifies this using the installed signer. HTTPS redirects are limited to the repository tag and its GitHub asset namespace. Checks are limited to 8 KiB and downloads to 64 MiB, with timeouts. Temporary files stay in private cache. The app checks the APK identity, non-debuggable flag, certificate, SDK, size and increasing code, hashes the bytes again when writing the installer session and requires Android approval through [PackageInstaller](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams). Android performs the final package signature and policy checks. A compromised signing key remains a serious risk.

### Updating and migrating on Samsung

- Use **More → Help & About → Software updates**. The new debug build shows its channel, version and backup shortcut. Release checks are unavailable on debug. In an enabled release, use **Check for updates** or opt in to checks on launch or foreground return at most once every 24 hours. GitHub receives an ordinary network request including your IP address. The app stores the preference, check time, reminder time and verified manifest locally. No background polling, automatic downloads, remote JavaScript updates or forced restarts.
- Save open work and park before updating. Review notes, size, version and date. **Remind me later** hides the offer for a day unless checked manually. Android may require separate approval for this source. Only proceed if permitted. Confirm any download, including mobile data, then review the verified installation through Android. Cancel or decline at any prompt. Switching away cancels active transfers. A failed check leaves fuel searches available. If the installer is unavailable, verify the approved signed release independently on your PC as above and transfer it privately for normal Android installation where permitted. Respect every security block.
- The debug and release apps have **separate storage**. Before migration, in the debug app export a JSON file under **More → Settings → Personal data → Prepare backup** to private local storage. Install the approved release alongside it. In the release app back up any existing data, select **Import backup**, inspect the preview and choose **Replace** only if you want to copy the old settings and budget over the target. Tick confirmation and confirm import. **Merge** preserves target settings and budget. Verify the Garage, refuels, spending, favourites, local alerts and preferences on the target. Keep the original app and its data. Personal Insights is derived from the records. Email subscriptions remain server-side.

### Two-version Samsung acceptance plan

The original migration test below is for reference. Never reuse a published code or start a second production signing identity. For the existing release installation use the [Stage 11.5 checklist](#stage-115-samsung-checks).

**Keep the original app installed. Never clear its storage.** A backup made now protects only records still on the device. Records already erased by uninstall can only be recovered if a separate usable copy exists.

1. Before touching the installed 1.2-debug app, use **More → Settings → Personal data → Prepare backup**. Save privately outside app storage, check the file exists and keep a second private copy. In 1.2.1 and 1.2.2, **More → About FuelScope → Software updates → Prepare backup** opens the same Android save picker. Cancel leaves data unchanged.
2. Complete the isolated tests first. With the existing key and separate signing approval, prepare verified release A (example code 4). Verify again on the PC, transfer by USB and install alongside debug only if Android permits. Do not bypass security warnings. Neither side needs to be uninstalled. Open About and confirm the release channel, code and update controls.
3. Use disposable data in release A before migrating anything valuable. Create a vehicle, a refuel and budget, a favourite, a local alert and distinct theme and feedback settings. Note values and export a separate test backup. Verify cancellation and the import preview. Keep this backup distinct from the original debug backup.
4. Increment both version values and repeat the build and verification for B (example code 6) with the same key. Only after separate publication approval, upload exactly the three B files to the correct stable GitHub release, e.g. tag `android-v6`, marked latest. GitHub assets will be public. A draft or local build cannot prove the live download path. A can remain private for this test.
5. In A manually check, inspect B's notes, size, date and code. Check the More badge, the About indicator and a single polite announcement in More. Reopening should stay quiet. Test **Remind me later**, then manually check again. Verify daily checks are optional and never download automatically. Test an interrupted connection, cancellation, denial of installation permission and leaving the app mid-download.
6. Save open work, back up A and approve a verified download and Android installation while parked. Expect **Update**. Stop if asked to remove the existing app. Check B's version after opening and again after closing and reopening. Verify all test records, spending totals, preferences, alerts, location, prices, sounds, vibration and Back. Rechecking must not offer the installed code. Check debug storage separately.
7. Only when ready to migrate, back up the target and import the original debug JSON under **Settings → Personal data**. Review counts and confirm deliberately. Merge keeps target settings and budget. Replace overwrites supported target data, including test records. Verify real records in the release before relying on it. Keep the original debug installation and independent backups.

## Integration and release order

**Oracle** requires no update, migration or restart. The owner confirmed HTTPS access and the existing exact origins `https://fuelscope-webscraper.pages.dev` and `https://android.fuelscope.localhost`. Leave this allowlist intact. Only the existing backend collector talks to Fuel Finder.

**Cloudflare Pages** — Android updates require no Pages deployment. Publish the Stage 11.5 website and PWA changes separately via the normal Pages workflow if desired. For ordinary website or PWA releases use the existing `frontend` project root, Node 22+, `npm ci && npm run build`, output `dist`, and unchanged public API environment. Never publish `dist-android` or an APK as the Pages build. Website deployment is independent of the Android configuration. Packaged UI changes require rebuilding, syncing and installing a new APK.

## Distribution review · 15 December 2026

- The PWA remains the public £0 option. A personal local build is free. [Android developer verification guidance](https://developer.android.com/developer-verification/guides) distinguishes developer testing, including ADB, from public distribution. No ADB install was performed.
- [Android's verification schedule](https://developer.android.com/developer-verification) began on 30 September 2026 for participating stores on certified Android 8+ devices in Brazil, Indonesia, Singapore and Thailand. Broader global rollout is planned for 2027. This does not establish a UK deadline or guarantee future unrestricted direct installs. Check current rules and device policy before distributing.
- [Limited distribution](https://developer.android.com/developer-verification/guides/limited-distribution) currently allows up to 50 explicitly authorised devices. It is free but requires a Google account with two-step verification, contact email, a linked Google payments profile, package registration and device authorisation. No government ID is listed for this path. Deferred under the no-payment-details policy. No account was created.
- [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) can host release assets under 2 GiB each. [Website distribution](https://developer.android.com/distribute/marketing-tools/alternative-distribution) is technically possible within existing free hosting limits. Neither channel removes verification, trust or signing requirements. Neither was enabled. If ever approved, publish only reviewed release builds with a checksum, version and trusted download source.
- [Android signing](https://developer.android.com/studio/publish/app-signing) requires protecting the release key and using a compatible signer, stable ID and increasing version code for updates. Retain the existing production key. Do not rely on seamless upgrades from a debug package.
- [F-Droid](https://f-droid.org/en/docs/Inclusion_Policy/) requires suitable free software licensing and dependencies. Source and asset rights need review and the current location stack depends on Google Play Services. Eligibility is unconfirmed. No submission, paid developer programme, iOS native project or paid hosting is planned.

## Outstanding real-device checklist

The owner confirmed launcher, splash, launch, map, live stations, location, More, Android Back, AMOLED and reopening on the original Samsung build. The owner also reports working sound and vibration on the Stage 11.2 APK. The owner confirmed installing 1.2.1. The in-place 1.2.2 → 1.3.0 update and new sound palette still need hardware acceptance.

- Test the first tap after launch, navigation, panel close, fuel switch, markers, favourite, vehicle save and a confirmation. Check rapid taps, cancelled gestures, typing and map drags for stray feedback. Test each duration and toggle each feedback category off and on.
- Switch apps, lock/unlock, then tap again. Check for silence on return until interaction, reliable next-tap output and no delayed burst. Repeat in aeroplane mode and after reconnecting. Check an open form and restart to verify saved settings. If playback fails, copy local diagnostics immediately and record what you actually heard or felt.
- Check system bars, cutouts, gesture and three-button navigation, portrait and landscape, keyboard resize, large text, modal scrolling, map controls, all themes and Back behaviour.
- Deny and allow approximate and precise foreground location, check manual fallback, then verify no tracking after leaving Driving Mode.
- Use disposable records to check backup merge, replace confirmation, cancellation, CSV and image saves, share sheet, Maps and GPX file selection. Check process recreation and same-key update with saved data.
- On an iPhone verify Safari installation, standalone launch, offline fallback, keyboard and return from background.
