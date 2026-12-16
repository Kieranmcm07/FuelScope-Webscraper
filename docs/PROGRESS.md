# FuelScope 1.3.1 (Android code 7)

The active nav tab now uses a sliding underline with short colour and press transitions. The desktop header uses eight theme-specific lighting layers. Mobile navigation retains its layout. Narrow screens hide the decoration, tablets show it without motion, and desktop movement pauses in a hidden tab. Both reduced motion and FuelScope's animation preference apply.

All 216 frontend tests, TypeScript and the website and Android production asset builds passed. Headless Brave checked the eight themes at 320, 768 and 1366 px, and all four navigation destinations with touch emulation at 390 px. Keyboard focus, the moving underline and both motion settings passed. Physical devices and packaged APKs were outside this check.

[Desktop before](screenshots/header-before-1920.png) · [Desktop after](screenshots/header-after-1920.png) · [Mobile before](screenshots/header-before-390.png) · [Mobile after](screenshots/header-after-390.png)

---

# Stage 11.5 · FuelScope 1.3.0 (6) · 16 December 2026

**Maintenance checkpoint.** Local builds only. No production signing, publishing, installation or deployment. [Release notes and menu comparison](RELEASE_1.3.0.md) · [Owner signing and Samsung checks](ANDROID.md#130-handover) · [Maintenance](MAINTENANCE.md).

- More has eight primary destinations in four groups, down from 15 in five. The selected vehicle shares the Garage row. Spending and Personal Insights open from Garage, history and comparison from Market Centre, and the guide, quiz and sources from Help & About. Station filters stay in the main results. Back restores focus to the initiating shortcut.
- Shorter settings and clearer calculator, Driving Mode, Garage, spending, alert, market and comparison text. Details such as station amenities, GPX guidance and project history use disclosures. Existing safety, privacy and freshness information, update indicators and eight themes remain.
- Replaced generated effects with 13 edited CC0 recordings and produced effects mapped to 19 previews. [Source register](../frontend/src/audio/AUDIO_CREDITS.md). One on-demand 92,178-byte same-origin WAV, decoded in memory with shared clip buffers. No audio CDN. Source inspection covered silence, envelope, peaks and high-frequency content. The 21–388 ms clips measured about −26.0 to −26.6 LUFS with measurement-only padding to 500 ms. No listening test was possible.
- Review exports now reject additional signing/password formats, temporary files and directory junctions. No production key, credential, Android permission, collector, server or database change. The update-enabled release retains package `uk.fuelscope.app` and the signed manifest contract. The 5 → 6 test uses a disposable identity, not the owner's signer.

## Measurements and verification

| Local check | Result |
| --- | --- |
| Main JS gzip level 6, decimal kB, 1.2.2 → 1.3.0 | Web 170.78 → 170.32, packaged 172.25 → 171.87. Audio is separate. Small differences include build metadata. |
| More panel height with demo vehicle | 390 px AMOLED 819 → 459 px. 1366 px Pearl 698 → 368 px. |
| Tests | 216 frontend, 104 backend, 11 Android JVM tests per variant (22 executions). All passed. |
| Production | TypeScript, web and Android Vite builds, Capacitor sync, offline Gradle debug and update-enabled unsigned release builds passed. 46 compared assets matched in each APK. Debug signature verified. |
| Android lint | No errors. Eight debug and five release warnings. Review resource, SDK, dependency and monochrome icon notices on tooling updates. Gradle deprecation and Python test-client warnings remain. |
| Dependencies | npm audit found zero vulnerabilities. OSV returned no matches for the checked 60 Android runtime Maven coordinates and 25 Python versions. Point-in-time checks only. |
| Browser | Headless Brave with local fixtures and simulated Android bridge or standalone mode. Widths 320, 360, 390, 412, 768, 844 landscape and 1366. Eight themes across the set, normal and enlarged text. Navigation, focus and overflow checks. Android-assets and PWA runs scheduled 19 non-silent Web Audio buffers each from one local request and invoked mocked haptics. |
| Repeated operations | Mock postcode, fuel, favourite, details, filters, comparison, history, six heatmap switches and offline recovery passed. Seven GPX import/clear and theme cycles ended with zero live route workers and 508 listeners after each forced GC. CSV blob checked. No long-term battery or memory claim. |

Real Samsung installation, sound balance, vibration, lifecycle, cutouts and live update approval remain owner checks. No physical iOS, emulator, production API or live release test. No extra cost. Pages deployment is separate from Android publication. Oracle needs no change.

---

# Stage 11.4 · Android 1.2.2 (5) · 15 December 2026

**Built locally. Production signing, publication and physical acceptance remain with the owner.** The owner confirmed signing and installation of 1.2.1 (4). The external 11.3.2 signing repairs, including `--retry-sign`, are unchanged. See the [release checklist](ANDROID.md#stage-115-samsung-checks).

- Map, Driving Mode and Journey Planner now share foreground location validation. Android checks fine/coarse permission separately from estimated accuracy, links to this installation's settings, and avoids requesting an upgrade when approximate access is granted. The browser retains its permission and geolocation path. Timeout, services off, denial and poor readings have distinct guidance.
- The refresh clock stops while hidden, paused or offline. Marker projection waits for visibility. Failed raster tiles can retry on return. The latest successful live station response per fuel stays in memory for the exact search. A status probe cannot promote old station prices to a new collection time. No persistent GPS cache, ongoing location watch or new upstream requests.
- Added local access, horizontal accuracy, reading duration, connection signal and first content paint to Feedback diagnostics. A successful Android JSON save records its date locally. Import preview, confirmation and synchronous recovery remain in place. Backup validation and export logic now load with their panels. Improved Driving Mode loading text, retained-price warnings and the phone settings touch target.

## Local measurements

Gzip level 6, decimal kB, comparing existing production outputs to the new builds. Chunk hashes and build metadata can affect small differences.

| JavaScript | Before | After |
| --- | ---: | ---: |
| Website main | 171.56 | 170.78 |
| Android main | 172.75 | 172.25 |
| Web vector renderer | 302.28 | 302.29 |
| Android vector renderer | 302.29 | 302.29 |
| Map worker, both | 165.32 | 165.32 |
| Chart library, both | 110.59 | 110.59 |
| Journey Planner, web / Android | 10.32 / 10.33 | 10.27 / 10.28 |

The existing on-demand vector renderer and charts remain separate. No new libraries. A Node 22 synthetic benchmark comparing 500 unchanged nested rows avoided the per-poll lookup map and replacement array. Median time per poll was 0.1242 → 0.1031 ms across 13 alternating batches of 150 polls after warm-up. A simulated 30 minutes hidden produced 30 → 0 refresh timer callbacks, with zero subscriber calls in either case. These are local work counts and timings. Battery life, WebView startup speed and long-run memory on hardware remain unmeasured.

## Checks

- 214 frontend tests passed. 25 backend Android-origin, deployment and maintenance compatibility tests passed with one Starlette test-client deprecation warning. Android JVM tests passed in both variants (10 each). TypeScript, both production asset builds, Capacitor sync, Gradle debug and update-enabled unsigned release, and whitespace checks passed. Existing Vite chunk-size and Gradle deprecation notices remain.
- Android lint reported zero errors and 8 debug / 6 release warnings (dependency currency, resources, debug themed icons). npm audit returned zero findings. OSV found no matches among 60 public resolved Maven coordinates checked. These checks do not cover all possible security issues.
- Android SDK checks confirmed separate IDs, code 5, valid debug signature and unsigned release with update permission. Both APKs matched the 45 checked HTML, JavaScript and CSS files in the Android build.
- Headless Brave with demo data and mocked Capacitor APIs at 320×568, 360×780, 390×844, 412×915 and 844×390 covered light, dark and AMOLED layouts, backup UI, Back, Driving Mode, approximate-to-precise refresh, settings handoff and connectivity events. Also checked the map accuracy hint at 320 and 390. Web demo checks covered postcode, fuels, favourites, details, filters, comparison, history, six heatmap cycles, offline fallback and recovery. No physical Android, real permission, battery, sound, vibration or live update claims.
- Additional cost £0. No backend or hosting changes. Deploy `frontend/dist` through the existing Pages workflow only to release shared website/PWA changes. Android needs owner signing and separately approved distribution. Stage 11.4 ends here.

# Stage 11.3.1 · Release activation readiness · 15 December 2026

**Prepared locally. Permanent signing, distribution and physical acceptance remain pending.** [Owner commands, backup precautions and Samsung test plan](ANDROID.md#preparing-an-update-enabled-release). No installation, publication, deployment, new dependency or cost. Oracle, CORS, collection and Cloudflare Pages remain unchanged.

- Proposed 1.2.1, code 4. The installed 1.2-debug code 3 remains separate. The owner can enable update support per build with `build-release.bat --with-updates` and two explicit confirmations. `--verify` independently checks the final three artifacts against the public certificate pin. Missing keys correctly stopped the release workflow. The GitHub remote still resolved to public Kieranmcm07/FuelScope-Webscraper, ID 1471014363.
- Shared Android status feeds both More buttons, About and Software updates. One announcement per signed release or requested reminder period, with no forced dialog. Signed metadata older than the highest previously verified code is rejected. The existing device-only JSON backup picker is accessible from Updates with clearer update, restore and migration guidance.
- 205 frontend tests, 25 backend compatibility and security tests and 10 Android JVM tests per variant passed. TypeScript, web and Android builds, sync, Git whitespace and debug signature checks passed. npm audit found zero vulnerabilities. Android release lint found 0 errors and 8 dependency/resource warnings.
- Both default APKs omitted installer permission. A separate Gradle fixture confirmed the approved configuration adds it and the private receiver to release only. Headless Brave used simulated Android callbacks and local data at 320×568, 390×844 and 844×390 for the notice, backup shortcut, controls and progress. JVM tests used ephemeral signing fixtures. No real release key, live GitHub transfer, signed release upgrade or Samsung test in this stage.
- Debug output `frontend/android/app/build/outputs/apk/debug/app-debug.apk` matches the original development certificate. `frontend/android/app/build/outputs/apk/release/app-release-unsigned.apk` is an unsigned intermediate. Neither is for public distribution.

# Stage 11.3 · Secure Android releases and opt-in checks · 15 December 2026

**Prepared and tested locally. Signing and public distribution await owner approval.** See [Android signing, update security, migration and device checklist](ANDROID.md). The owner reports working sound and vibration on the previous Samsung build. No permanent key generated, APK installed, release published, infrastructure changed or additional cost incurred. Neither Oracle nor Cloudflare Pages needs an update.

- The reported Play Protect text matches Google's Uncommon category. Signing preserves developer identity but cannot guarantee approval. Keep all device protections enabled. Release target SDK 36, non-debuggable, cleartext and backup disabled. Hardened review exports and ignore rules for signing files, binary keys and password settings.
- Shared Java 21 discovery for both launchers. `build-release.bat --check` stopped as intended with missing signing files. Key creation and signing require separate explicit approvals. The launcher validates the certificate fingerprint, APK signer, application ID, SDKs and version before outputting a checksum and signed manifest. The permanent-key workflow remains untested with an owner key.
- **More → About FuelScope → Software updates** reads the Android version. Debug stays separate. Approved release builds can check the fixed public GitHub source manually or daily on foreground use, defer, download with consent, cancel and request Android installation. Signed metadata, bounded HTTPS transfers, APK identity, version and digest checks protect handoff. Default builds omit installer permission. An isolated manifest fixture confirmed the gated configuration. Existing v1 local transfer and confirmation retained.
- Artifacts under `frontend/android/app/build/outputs/apk/` are `debug/app-debug.apk` (1.2-debug, code 3, original debug signer verified) and `release/app-release-unsigned.apk` (1.2, code 3, metadata checked only). Never distribute either file. No signed production build exists from this run.
- 201 frontend tests, 25 backend compatibility/maintenance tests and 9 JVM tests in each Android variant passed. TypeScript, website and Android builds, Capacitor sync, Gradle assemblies and whitespace checks passed. Release lint reported 0 errors and 8 warnings about dependency version and resources/icons. npm audit reported 0 vulnerabilities. OSV returned no matches for 60 public Maven coordinates checked. These checks cannot exclude unknown vulnerabilities.
- Headless Brave tested the packaged UI with simulated native responses at 320×568, 390×844 and 844×390, including channel separation, permission state, progress and cancellation. JVM fixtures covered genuine signature verification with ephemeral keys, corruption, wrong signer, URL restrictions, network failures and cancellation. No live GitHub update, Samsung installation, device migration, Play Protect decision or real installer result was tested. Verify two signed versions and the actual asset redirect path before distribution.

# Stage 11.2 · Android and PWA feedback · 15 December 2026

**Debug APK built. Samsung feedback acceptance pending.** See [build, in-place update and device checklist](ANDROID.md). The owner confirmed live data and the existing two-origin CORS setup with the previous APK. No changes to Oracle, CORS, collection, signing keys or dependencies. No installation, deployment or publication. Additional costs £0. Deploy the regular Cloudflare Pages build for website/PWA changes only.

- Audio activation relied on pointer-down for touch. Recovery could lose a first cue during suspension, suppress later taps on a stalled audio clock or disconnect a slow-starting sound. Kept Web Audio and the semantic palette. Added touch/pen release and trusted click activation, bounded resume (800 ms), cue expiry (300 ms), playback cleanup and a fresh-gesture requirement after backgrounding.
- Native haptics previously depended on a browser activation check. Few actions used them and browser pulses were only 10 ms. Added completed-action feedback, a 180 ms repeat guard, separate opt-in controls for interactions and confirmations/warnings, and three pulse durations. Uses Android touch semantics on API 33+, Capacitor on earlier Android and activation-aware browser vibration in the PWA. Existing settings and backups remain compatible.
- **Settings → Sounds → Feedback diagnostics** provides local test actions and a copyable status report, including native errors and available Android media volume. API outcomes cannot establish the physical cause of the reported silence. Real output, audio routing, app switches, lock/unlock and device vibration policy still need Samsung checks.
- Windows launcher validates JDK 21 locally. Checked default detection, valid Temurin 21 and incompatible Java 8 and Studio 25 environments. TypeScript, web and Android builds, Capacitor sync, Gradle debug build and JVM test passed. **200 frontend, 8 backend compatibility and 1 Android JVM tests passed**. npm audit reported zero vulnerabilities. Existing Vite chunk advisory remains.
- `frontend/android/app/build/outputs/apk/debug/app-debug.apk` (5,760,136 bytes) has the original `uk.fuelscope.app.debug` ID and signing certificate with version code 2. All 75 packaged frontend assets matched the Android build. APK SHA-256 `d49d58a7f1cfd73c07771ec33686b94b6bc2f9e3729362da2d859b70f8b994da`.
- Local headless Brave exercised touch input, Web Audio buffer starts, muted previews, preference changes, simulated native callbacks and standalone mode in portrait and landscape. Used mocked vibration. Checked layouts and themes from 320 to 1920 px, demo search, filters, station details, favourites, comparison, history, repeated heatmap switching and offline recovery. No configured emulator or real phone used. No new layout defect reproduced in these checks.

# Stage 11.1 · Zero-cost mobile foundation · 15 December 2026

**Android project and bundled assets complete. APK compilation and device acceptance pending.** See [Android setup, CORS, installation and distribution](ANDROID.md). No deployment, device installation, release signing, registration or native iOS work. No additional development, hosting or distribution costs.

- Added a Capacitor 8 project in `frontend/android` with provisional ID `uk.fuelscope.app` and separate debug ID `uk.fuelscope.app.debug`. The existing frontend builds locally into `dist-android` with the original pin, splash, system insets, themes and React features. The ordinary Pages build still targets `dist`. Only the web build registers the service worker.
- Shared adapters cover foreground location, opt-in haptics, Back, foreground refresh, external links, Maps and station sharing. Existing GPX and personal backup parsers run locally. The system save chooser supports CSV, JSON and PNG. App storage is separate from Chrome. Use **Settings → Personal data** to export, review and explicitly import a backup. Android automatic backup and device transfer are excluded in the project.
- About provides voluntary Android, Safari and desktop PWA guidance. The PWA remains the public channel. Public APK distribution is deferred. The currently free limited account still requires a payments profile.
- `build-android.bat --check` correctly reported missing JDK 21, SDK Platform 36 and SDK Build-Tools 35.0.0. The available SDK had Platform 37.0 and Build-Tools 36.0.0. Studio shortcut present but executable missing. No connected device or configured emulator was listed. No large tools were installed. Run the launcher after setup. No APK, JVM test run or instrumented Android test result is claimed.
- **Verification** — 194 frontend tests, 19 selected backend compatibility tests, TypeScript, web and Android Vite builds, Capacitor sync, whitespace and npm audit passed. No npm advisory findings. Gradle wrapper hash matched the official checksum. Parsed 14 XML files and verified all 75 packaged frontend files byte-for-byte. Main JS gzip 168.76 kB web and 169.08 kB Android. Vite size advisory and Starlette test-client deprecation remain. Android libraries have not been compiled or audited as a resolved Gradle build.
- Headless Brave used local fixtures. Browser checks covered eight sizes from 320 to 1920 px including 844×390 landscape and 125% root text, all eight themes, search, filters, details, favourites, comparison, history, heatmap and offline recovery. A separate mocked Capacitor bridge ran the packaged assets at 320×568, 390×844 and 844×390. Verified local navigation, permission denial, external handoff, JSON export invocation, GPX with four demo matches, foreground return and absence of web update requests. This does not verify native Java, device permissions, actual saved files, Android WebView, iPhone or deployed CORS.
- **Operations** — No backend code, migration or infrastructure changes. For live Android data, verify `https://android.fuelscope.localhost` in the existing exact Oracle CORS allowlist. If missing, an approved configuration update and container replacement are needed. Cloudflare Pages only needs its regular frontend deployment for the public UI changes. The existing single 300-second collector and disabled external routing remain unchanged.

# Stage Ten · Security, reliability and website polish · 14 December 2026

Local release candidate. No production changes, database migration, new dependency, external routing, extra collection requests or new operating costs. The cause of the December clean exit remains unknown. The empty batch observed later does not establish a connection.

## Changes

- **10.1** Added the Windows maintenance menu, guarded recovery of an existing exited container, stronger volume, identity, conflict and backup checks, rollback safeguards and read-only inventory. Cleanup now needs an operator, a preview and explicit confirmation. Protect at least three usable rollback points where available, seven completed archives and the last 30 days. Health output separates current, retained, stale and unavailable prices, short-lived certificate timing and available renewal evidence. See [maintenance and rollback](MAINTENANCE.md).
- **10.2** Limited email POST bodies to 8 KiB including streamed submissions, stopped reflecting validation inputs, tightened HTTP headers and hardened tracked-source exports. Replaced token-shaped examples in the provider schema. No active credential exposure was established. Review [security and audit limits](SECURITY.md) before sharing or deploying. Review exports omit untracked files.
- **10.3** Narrowed radius candidates before exact distance calculation, consolidated status reads into one SQLite snapshot, protected stored prices against empty and wholly unpriced replacements and handled collection setup failure. Cancelled obsolete location lookups on edit, clear and device search. The single 300-second collector remains in place.
- **10.4** Added navigation and search semantics, consistent postcode input bounds, About milestones, build identification and privacy explanations. Updated public metadata, homepage-only sitemap and install information. The service worker refreshes its fallback and handles connection failure and HTTP 5xx on home navigation. It does not cache private records or fuel prices, force reloads or erase personal data.

## Measured locally

Windows median for 60 five-mile searches on 8,200 synthetic stations fell from 3.059 to 0.294 ms with four exact distance checks instead of 8,200 and the same four results. Different station densities will produce different gains. Warm demo API medians in ms over 12 calls per endpoint follow. These figures include local test-client overhead and exclude real internet latency. Small differences may be noise.

| API | Before | After |
| --- | ---: | ---: |
| Status | 27.189 | 10.618 |
| Stations | 36.536 | 21.019 |
| Heatmap | 37.158 | 20.211 |
| Market | 2.849 | 3.111 |
| Journey index | 10.404 | 10.768 |

Selected production assets in gzip bytes, Stage 9.1 compared with Stage Ten. Lazy chunks load on demand.

| Asset | Before | After |
| --- | ---: | ---: |
| Main JS | 168128 | 168280 |
| Main CSS | 35286 | 35303 |
| MapLibre renderer | 299585 | 299586 |
| MapLibre worker | 163620 | 163620 |
| Shared line chart | 109820 | 109820 |
| Journey Planner | 10278 | 10278 |
| Heatmap | 3803 | 3805 |
| Savings Tracker | 6369 | 6369 |
| Spending chart | 1577 | 1576 |

## Verification

- 187 frontend and 103 backend tests passed, including mocked email, maintenance, release failure and security tests. TypeScript and Vite production build passed. The Vite large-chunk advisory and Starlette test-client deprecation remain. npm audit and OSV lookup of 25 installed Python package versions returned no known findings. Python dependency consistency passed. These checks exclude the deployed OS and image.
- Headless Brave against local demo data, with normal and 125% root text sizes, at 320, 360, 390, 412, 768, 1366 and 1920 px plus 844×390 landscape. All eight themes were represented. Checked panel width and accessible names, keyboard, Back, focus, reduced motion, More icon replay, touch emulation, sound dispatch, simulated device location, postcode and fuel changes, filters, favourites, station reopening, comparison, history, Garage, spending, CSV content, manual journey and GPX matching. Checked offline fallback on a dropped connection and HTTP 503, then successful online recovery.
- Six heatmap switches produced six requests and no remaining overlay canvases. Seven GPX import/clear cycles with settings and theme changes left zero matching workers and 512 listeners after forced garbage collection each time. This short test cannot establish long-term stability. No real delivery, live host, physical device, installed-store, screen-reader or sustained production load test.

## Operator handoff

Review all changes including new files. After approval, prefer updating the existing Oracle checkout first with `git pull --ff-only`, `sudo python3 scripts/server_health.py`, then `sudo python3 scripts/update_oracle.py` for full verification. If the canonical container is exited, use the [guarded recovery procedure](MAINTENANCE.md) before updating. Repeat health and check `curl --fail --silent --show-error https://132.145.21.179/api/status` for the active collector, database and a fresh scheduled collection. Retained data alone is provisional. No cleanup, certificate, volume or credential operation is required.

Deploy the reviewed revision to Cloudflare Pages with the existing API configuration, root `frontend`, `npm ci && npm run build` and output `dist`. The client remains compatible if Pages auto-builds first. Verify the build ID in About, response headers, prices and PWA update with a second visit. See [mobile preparation](MOBILE_PREPARATION.md) for future architecture options. Native implementation has not begun.

### Samsung checks still required

- Compare Chrome and the installed PWA in portrait and landscape. Check large text, TalkBack, system Back, input keyboard, safe areas, bottom sheet and map gestures.
- Test theme, reduced motion, tap feedback, actual vibration and audio after screen lock. Deny then grant foreground location and try manual search in Driving Mode.
- Switch fuels and heatmap, reopen stations, import and clear GPX, check spending and open a downloaded CSV locally.
- Verify offline launch and reconnect, then update with a form open. Confirm no unexpected reload and that Garage, records, favourites and preferences survive.

# Stage 9.1 · Visual consistency and interaction polish · 14 December 2026

Headless Brave reproduced three missing hover animations on the Stage Nine build. Journey Planner now follows a short diagonal movement, Compare stations moves each arrow head and shaft together in opposite directions, and Quick start rotates the compass needle inside its fixed ring. Existing icon motion now also covers swap, check, share, map tools, alert actions, audio preview and discrepancy buttons. Nested SVG paths respect touch feedback and disabled motion. Back now restores the selected-vehicle Garage shortcut when it was the entry point.

- All 186 frontend tests, TypeScript, production build and Git whitespace checks passed. Existing Vite chunk-size advisory remains. No backend changes or backend suite run.
- Local production build in headless Brave with demo data and a temporary profile. Mouse input and computed transforms verified each of the 15 destinations and the Garage shortcut in Pearl, Midnight and AMOLED. Pearl also covered replay after exit, both Garage focus targets, one audio source start per Garage activation and none on hover, Enter, Escape and reopening. OS reduced motion and the app setting each suppressed all 16 effects. A 360 × 800 emulated touch opened Journey Planner and returned without stuck press or icon animations. Physical Android, audible volume, haptics and assistive technology remain manual checks.
- Main gzip JS 168,084 → 168,128 bytes and CSS 35,037 → 35,286 bytes. No new runtime dependencies, requests, services or costs. Existing menu layout, panel widths and personal data are unchanged. Release through Cloudflare Pages only after review. No Oracle update or deployment performed.

# Stage Nine · Navigation and personal insights · 14 December 2026

**More** groups all 15 destinations under Planning & driving, My vehicle & finances, Fuel intelligence, Explore & support and Preferences. Desktop uses two columns. Narrow phones use paired buttons and vertical scrolling. The optional vehicle shortcut shows the selected Garage nickname, fuel and saved UK MPG. Back returns focus to the relevant menu destination. Existing shortcuts and browser history remain in place.

Desktop panels now allow 820 px for More, 900 px for Garage and price history, 1,000 px for comparisons, Market Centre and spending, and 1,080 px for Journey Planner, subject to viewport limits. The planner places endpoints and stop comparisons side by side when space permits and gives the route map more height.

**More → Fuel spending & savings** includes personal insights. The current month and year follow the vehicle selection. The trend compares equal calendar days with the previous month when both have entries. The selected period controls the recorded totals, average gap between visits, chart and text table, economy intervals, history and CSV export. Choose All time for the complete history and All vehicles to include unassigned visits. Charts include annual totals and up to 60 recent visit dates.

- Weighted pence per litre uses receipt pence (or rounded purchase amounts) divided by total litres. Estimated pump savings and travel costs are separate from recorded spending. No verified cash savings are inferred.
- Measured UK MPG and cost per mile use complete full-tank intervals for the same vehicle and fuel within the selection. The opening purchase is excluded, subsequent partial fills and the closing purchase are included. Missing fills can distort results.
- Budget progress always covers all vehicles this month. The existing daily-rate projection requires at least 14 elapsed calendar days, visits on three dates, a first-week visit and a recent visit. It depends on logging completeness.
- Exports are local UTF-8 CSV files with quoted text and spreadsheet formula protection. They include notes. Store and share them carefully. The existing personal backup remains the restore format. No storage schema changes.

## Verification

186 frontend and 94 backend tests passed. Production TypeScript and Vite build passed. Existing Vite chunk-size and Starlette test-client advisories remain.

Headless Brave used local demo data, a temporary profile and synthetic interactions at 320, 360, 390, 412, 768, 1366 and 1920 px. Coverage included Pearl, Midnight and AMOLED, normal zoom and selected 125% root text checks, More with and without a vehicle, Back and focus, Garage, history, comparisons, Market Centre, filtered spending, text chart values, nested deletion cancellation, GPX import, route rendering and heatmap restoration. The empty-Garage menu measured 820 × 627 px at 1366 and 1920. At 320 × 568 it required 188 px of vertical scrolling. A second pass with animations off checked button focusability, dialog cancellation via requestClose, focus restoration, reopening and the planner layout at all seven widths. No live tiles, physical Samsung, Android system Back, physical Escape key or screen reader tests.

Gzip bytes from local production builds using the same Node zlib settings

| Asset | Stage Eight | Stage Nine |
| --- | ---: | ---: |
| Main JS | 167,737 | 168,084 |
| Main CSS | 34,713 | 35,037 |
| Journey Planner JS | 10,272 | 10,280 |
| Journey Planner CSS | 1,437 | 1,516 |
| Spending JS | 6,113 | 6,373 |
| Spending CSS | included in main | 539 additional |
| Spending chart JS | included in spending | 1,577 on demand |
| Shared chart library | 109,820 | 109,820 |
| MapLibre renderer / worker | 299,586 / 163,620 | 299,586 / 163,620 |

**Release** requires only the normal Cloudflare Pages frontend deployment after review. No Oracle update, dependency, external service, data migration or additional cost. Automatic routing remains disabled. Nothing deployed.

**Next checkpoint** Keep the existing Samsung checks and add More at enlarged font size, hardware Back and keyboard focus, long vehicle names, nested cancellation, offline CSV download and opening the exported file in a spreadsheet. Check chart summaries and budget text with TalkBack.

# Stage Eight · Route intelligence · 14 December 2026

**More → Journey Planner** keeps road mileage and adds private GPX import. Expand the journey map to inspect the supplied line, endpoints, reported prices and selected stop. Compare with another reported station using confirmed extra road miles. The app preserves My Garage defaults, fuel estimates, station details, favourites and Google Maps handoff. Unknown access, insufficient range and unverified data are surfaced. Maps can choose a different route.

See [route methodology, ONS attribution, privacy and official HeiGIT research](ROUTE_INTELLIGENCE.md). Automatic routing remains disabled. No service credentials or configuration required. No live routing, new dependencies, costs, migration or collection changes.

## Verification

182 frontend and 94 backend tests passed. TypeScript and Vite production build passed. Existing Vite chunk-size and Starlette test-client advisories remain. Headless Brave used a temporary profile, local demo data, blocked external page requests and synthetic controls at 320, 360, 390, 412, 768 and 1366 px. Checks covered manual mileage, malformed and disconnected GPX rejection, valid track and route imports, map Canvas pixels, station selection and details, fuel changes, clearing, closing and heatmap restoration. Changing corridor width did not repeat the index request. Live map tiles, physical touch, live routing and real Maps handoff were not tested.

Same Windows portable Node 22.23.5 toolchain, individual production assets in gzip bytes.

| Asset | Before | After |
|---|---:|---:|
| Main JS | 167,650 | 167,745 |
| Main CSS | 34,713 | 34,713 |
| Journey Planner JS / CSS | 7,668 / 1,120 | 10,268 / 1,437 |
| GPX reader and coverage mask | 0 | 6,046 |
| Matching worker | 0 | 831 |
| Route stops | 0 | 2,579 |
| Journey map | 0 | 1,557 |
| Heatmap JS | 3,803 | 3,803 |
| Vector renderer / worker | 299,585 / 163,620 | 299,587 / 163,620 |
| Chart | 109,819 | 109,820 |

A local Node run matching 8,171 synthetic stations against a 4,000-point track with a two-mile corridor found 43 candidates in about 1.1 ms per run (sixth ordered time of 12 runs). This excludes download, worker startup, message transfer and rendering.

## Release and acceptance

1. After review and publication of the backend code, update Oracle from its existing checkout for the new read-only station index. No changes to credentials, Docker, HTTPS or the updater. Observe the usual readiness checks in [maintenance](MAINTENANCE.md).

```bash
git pull --ff-only
sudo python3 scripts/update_oracle.py
sudo python3 scripts/server_health.py
curl -fsS --compressed 'https://132.145.21.179/api/journey/stations?fuel=E10' | python3 -c 'import json,sys; r=json.load(sys.stdin); print(r["fuel"],r["last_success"],len(r["stations"]))'
```

2. Publish the frontend via the existing Cloudflare Pages GitHub workflow on main, root frontend, Node 22, npm run build, output dist. Prefer backend first. If a single push triggers Pages first, GPX candidates remain unavailable until Oracle updates. Manual estimates still work.
3. Samsung acceptance while parked: try Chrome and installed PWA, portrait and landscape, keyboard, file picker, clear/reopen, route map zoom and pinch, dark/light/AMOLED, screen rotation, long routes, interrupted connection, sound and Back. Confirm a low tank excludes distant waypoints and check route differences in Maps. Retest the Stage Seven checklist below.

Checkpoint only. No production changes. Next recommended work is physical-device acceptance and privacy review before considering any hosted provider.

# Stage Seven · Interactive fuel price heatmap · 14 December 2026

Select **Price heatmap** on the map. Tap a dot for area statistics or use the key for a keyboard-accessible list and exact band limits. **Inspect stations in this area** opens the contributing reports in price order, 30 at a time, with links to existing station details. Stations remains the default. Switching modes keeps the camera and fuel. The results sheet still follows normal search filters.

## What the map measures

- One current report per eligible non-closed station for the selected fuel, including unusual reports, using the same full snapshot and arithmetic mean as the UK board. No cluster minima, 80-row browse samples, interpolation or historical predictions.
- Web Mercator grid cells follow zoom, capped at level 15 and coarsened when needed to keep at most 400 cells per response. One Canvas dot per occupied cell anchors at an observed station in view. The place name is a sample site. Statistics cover the whole cell even at viewport edges. No observations means no dot. Nearby dots can overlap, so the area list also exposes every returned cell.
- Mean price determines colour. Thresholds are −4, −1, +1 and +4 p/l around the UK mean rounded to 0.1p/l. Each boundary starts the higher band. Grey means fewer than three reports. Coverage uses all non-closed stations in the cell as the denominator. The 50-litre comparison uses unrounded means and excludes travel. It is withheld for sparse, flagged, demo, retained, stale, failed-refresh and offline samples.
- A six-entry in-memory cache is keyed by fuel and resolution and invalidated on a new successful collection. Status is checked separately against the revision. Failed collections keep the last valid prices. Inspection of an expired revision returns 409. The lazy client shares the existing viewport debounce and refresh clock, cancels superseded requests and removes the Canvas layer on exit.

## Measurements and release checks

Local Windows production builds with Node 22.23.5, gzip bytes per asset.

| Asset | Before | After |
|---|---:|---:|
| Main JS | 167,317 | 167,652 |
| Main CSS | 34,205 | 34,713 |
| Heatmap JS / CSS, on demand | 0 | 3,802 / 709 |
| Vector renderer | 299,586 | 299,585 |
| Map worker | 163,620 | 163,620 |
| Chart | 109,819 | 109,819 |
| Journey Planner JS | 7,665 | 7,665 |

Local synthetic benchmark with 8,171 in-memory stations and zoom 5 UK-wide bounds. Median grid view time was 11.56 ms across five cold builds and 1.36 ms across 25 cached reads, excluding SQLite, HTTP and status. The 104-cell test view compressed to 5,985 bytes. These figures do not measure production latency or phone frame rate.

176 frontend and 93 backend tests passed. TypeScript and Vite build passed with the existing large-chunk advisory. The backend suite retains a Starlette test-client deprecation warning. Headless Brave rendered the production frontend with an isolated demo API and external requests blocked at 320, 360, 390, 412, 768 and 1366 px. Synthetic clicks checked lazy loading, simulated 404 recovery, marker positions, painted Canvas and dot selection, list and station details, E5 selection and layer cleanup. Real tiles, WebGL fallback, physical touch and installed PWA behaviour still need device checks.

## Deployment and Samsung checklist

1. Publish the Oracle backend first for the read-only /api/heatmap and /api/heatmap/stations endpoints. Use the existing updater. Verify a matching collection and UK mean against the board. No migration, new dependency, collector, credentials, infrastructure or running cost.
2. Publish Cloudflare Pages next. An older backend leaves Stations usable and the heatmap offers Retry. No deployment was performed.
3. Repeat the Stage Six checks below. In Samsung Chrome and the installed PWA, switch modes during a search, check Northern Ireland and coastal areas, pinch zoom, pan, rotate, resize the sheet and try the tools with both vector and raster styles. Check key visibility, keyboard list, sparse warnings and station reopening on AMOLED and Pearl.
4. Switch all three fuels rapidly on a slow connection. Background, reconnect and confirm retained prices have a warning and no 50-litre estimate. Return to Stations and confirm the camera, fuel, prices, logos and controls.

Stage Seven checkpoint. Next recommended work is real-device and live basemap validation.

# Stage Six · Performance, mobile experience and usability · 13 December 2026

- Successful searches and map refreshes now use their own collector status. A failed online search can still request status separately. Older or malformed collection dates cannot replace a valid dated snapshot on the same request. The collector, polling interval and backend are unchanged.
- Unchanged JSON records retain their references without serialisation. The results list and active filters reuse work across unrelated renders. Open-now filters still recheck the time. Station rows pick up corrected coordinates and price warnings. Selecting a station only changes marker emphasis unless the camera also moves. Basemap initialisation waits for map readiness.
- Email sign-up loads on demand. Email link handling stays in the entry bundle. Retailer images can load lazily. Touch feedback no longer moves labels around native text, number and slider controls. The existing audio recovery, sound levels, themes and motion preferences remain in place.
- In **More → Journey Planner**, select both places to swap them without repeating station queries. Swap keeps one-way mileage for review, resets the manual price and clears stop choices and detours. Clear journey restores the original vehicle defaults. Tank, refill, price and detour inputs expand on demand. Compare both fill costs, check range and review the stop order before opening Maps.
- Return estimates double the entered mileage. The link orders departure, optional outward fuel stop, turnaround and departure. This uses at most two intermediate points. [Google Maps URL guidance](https://developers.google.com/maps/documentation/urls/get-started#directions-action) documents platform limits. Check that the opened route includes the turnaround and intended fuel stop. FuelScope does not calculate driving routes.

## Local measurements and verification

Gzip bytes from the same Windows portable Node 22.23.5 production toolchain using zlib.gzipSync. These are individual asset sizes, not a measured page transfer.

| Asset | Before | After |
| --- | ---: | ---: |
| Main JS | 169,288 | 167,327 |
| Main CSS | 34,205 | 34,205 |
| MapLibre renderer | 299,586 | 299,586 |
| MapLibre worker | 163,620 | 163,620 |
| Chart | 109,819 | 109,820 |
| Journey Planner JS | 7,000 | 7,667 |

Local reuseRecords benchmark comparing 500 unchanged cloned station rows with opening hours and three fuels. Median per call across seven batches of 50 calls after five warmups fell from 1.005 ms to 0.233 ms. JSON.stringify calls per comparison fell from 1,000 to zero. Both versions retained the input array. Browser load time, scrolling and frame rate remain unmeasured.

171 frontend and 90 backend tests passed. TypeScript and Vite production build passed. Vite still warns about large chunks and Starlette warns about its test client dependency. Only the frontend needs publishing to Cloudflare Pages. No Oracle update, migrations, dependencies or additional costs.

## Samsung and browser acceptance checklist

No browser or physical device was connected. Automated geometry, event and server-rendered markup tests do not verify the rendered experience.

1. While parked, check Samsung Chrome and installed PWA. Also check 320, 360, 390, 412 and 768 px plus desktop, portrait and landscape. Try AMOLED, Midnight and Pearl. Look for clipping, keyboard obstruction, safe-area gaps and horizontal scrolling.
2. Search for a postcode, change fuel rapidly, filter, pan, zoom, drag the sheet, reopen a station with a long name, save and compare. Check logos, warnings, prices, map controls and directions.
3. Open Journey Planner. Enter mileage and MPG, restore Garage values, try low fuel, choose two stations and a detour. Swap twice and switch trip type and fuel. Verify old detours and waypoints stay cleared. Confirm the return stop order in Maps, clear the journey and use browser Back.
4. Check Fuel Market Centre charts, Garage, Savings Tracker, Settings and email alert controls. Test keyboard focus, scrolling and Back. Try rapid taps and reduced motion. Background the app and check sound previews on return.
5. Go offline and reconnect. Check retained data warnings and successful refresh without duplicate alerts, a map reset or an unexpected panel opening.

Stage Six checkpoint. No deployment performed.

# Stage Five · Journey Planner · 13 December 2026

Open **More → Journey Planner** while parked. Select two UK towns or postcodes, or explicitly request a one-time departure fix. Enter one-way road mileage and choose one way or return. Return doubles the entered miles. My Garage supplies the selected vehicle's defaults. Changes stay in the panel. Back returns to More.

- Estimates use UK MPG and 4.54609 litres per imperial gallon. The journey budget uses a manual price or the selected departure price. Range and fuel remaining use current tank contents without planned purchases. Allow a reserve. The estimate excludes any extra station mileage.
- The two searches use the existing cached station endpoint and a shared 1, 3, 5 or 10 mile straight-line radius. The planner has no road geometry. It cannot tell whether a station is on the route, estimate arrival times or predict opening at arrival. Expand the selected station for details, favourites and directions.
- Automatic selection puts unusual reports last. Pump differences require two distinct, unflagged stations in the same fresh live collection. Net savings require explicit additional road miles, including any return detour. Travel fuel is valued at the higher comparison price. No result implies that a driver should wait to refuel.
- No journey history, continuous tracking or new provider. Explicit searches use the existing place cache (30 days) and may send the query to Postcodes.io. Coordinates go to FuelScope for station lookup. The Google Maps action passes the endpoints and optional outward stop only when pressed. Check the itinerary there because [waypoint support varies by platform](https://developers.google.com/maps/documentation/urls/get-started). No routing API is used.
- Frontend release only. No Oracle update, configuration, new dependencies or additional running costs. Follow up with real-phone checks of search, location permissions, station controls and Maps handoff during Stage Six.

# Stage Four · Fuel Market Centre · 12 December 2026

Open **More → Fuel Market Centre** or **View price trends** on the forecourt board. Select E10, E5 or B7, then Trends, Price bands, Retailers or Regions. No account or external lookup is required.

- Each eligible station contributes one reported price per fuel. Unusual values stay in all figures. Group differences compare unrounded means. Fewer than ten reports is marked as a small sample. Retailers use the supplied brand with whitespace, case and selected exact aliases normalised. The Independent and missing-brand groups can represent multiple operators.
- The histogram uses eleven 2p bands around the median and two open-ended tails. Below-average share uses a strict comparison against the unrounded national mean.
- The seven- and 30-day charts retain hourly observations and explicit missing points. Range extremes use all recorded national averages in the window. Continuous coverage requires positive counts, a prior observation and no gap over ten minutes. Verified price changes additionally require the same station-set hash throughout, fresh data and a matching UK local comparison time. Retailer and regional breakdowns are current snapshots only.
- The existing statistics endpoint retains its default response. The map requests `?view=board` without chart history, and the lazy-loaded dashboard requests `?view=market`. Market breakdowns are computed on demand once per collection. The statistics cache lasts 30 seconds. No new tables, migration, scheduled work or Fuel Finder requests.
- Both Oracle and Cloudflare need updating. Include the tracked regional data file in the backend release. No new environment settings or paid services. The optional heatmap is deferred to avoid changes to the map layer and misleading sparse coverage. Journey Planner has not started.

### Geographic data

[International Territorial Level 1 (January 2021) Boundaries UK BGC](https://www.data.gov.uk/dataset/772cce9d-962b-477f-98bb-7f31dbe8b66a/international-territorial-level-1-january-2021-boundaries-uk-bgc) is a dated, 20 m generalised, coast-clipped geography. Source: Office for National Statistics licensed under the [Open Government Licence v.3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Contains OS data © Crown copyright and database right 2021. See [ONS licence and attribution](https://www.ons.gov.uk/methodology/geography/licences).

FuelScope derives a compressed interior-only index. Points within uncertain boundary strips, offshore, invalid or ambiguous are Unknown and remain in national figures. English regions roll up into England. This is a geographic estimate from supplied station coordinates, not an address or postcode lookup.

To reproduce, save the [ONS GeoJSON export](https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services/International_Territorial_Level_1_January_2021_UK_BGC_2022/FeatureServer/0/query?where=1%3D1&outFields=ITL121CD,ITL121NM&outSR=4326&geometryPrecision=6&f=geojson) locally and run `python scripts/build_market_regions.py path/to/regions.geojson` from the repository root. The script validates all twelve codes and creates `backend/itl1-2021.json.gz`. The server never downloads boundaries. Rebuild only when deliberately updating the data.

# Intelligence update · Stages 1–3 · 12 December 2026

- Branded email and plain text share one snapshot. Links use the public station ID and fuel. Only signed verification and deletion actions manage subscriptions. No new email configuration is required.
- Weekly and 30-day summaries show one collection. The earlier comparison uses the last same-rule observation at or up to ten minutes before one interval earlier. It compares a station with itself or an area minimum with the same area's minimum. The cheapest station may change. Area savings use 50 litres before travel and are omitted when flagged prices enter the average.
- Quality checks run once per cached snapshot for each fuel with at least 30 eligible reports. A candidate must differ from the UK median by at least 30p/l, 25% and six median absolute deviations. With five or more other stations within ten straight-line miles, the price must also differ from their median by 25p/l and 20% in the same direction. With fewer peers the UK difference must reach 40%. Historical national lows have only aggregate context, so warnings require at least 30 stations and a gap of 30p/l and 40% below that collection's mean.
- Flags are advisory. All valid reports still count in averages, records, pump-price ordering and alert thresholds. Best nearby puts flagged reports last. Confirm unusual reports at the forecourt and use Report a Discrepancy for actual mismatches.
- The bell opens Alerts Centre. Local automatic alerts can be paused independently of target rules. Paused automatic checks still advance their baseline. Email changes require the signed deletion link and a newly verified rule.
- Station details load 7, 30 or 90 UTC days on expansion. Each day uses the last available observation and gaps remain empty. History uses a bounded five-minute memory cache. Sharing creates a direct station link and optional local PNG snapshot without user coordinates.
- Release requires both the Cloudflare frontend and Oracle backend. Publish the frontend first so emailed links resolve. No database migration, new secrets, service or paid dependency.

# Global expandable controls - 9 December 2026

- Migrated public native details/summary sections to shared Disclosure: recommendation,
  opening hours, estimates, filters, comparisons, Settings, garage, refuel records,
  chart tables, privacy and national price-board methodology. Unused diagnostics excluded.
- Preserved desktop-open recommendation/price-board behaviour, initially open quiz stats,
  and always-open expanded email forms. Controlled and default-open states supported.
- Shared full-width keyboard button, expanded/controls semantics, inert collapsed content,
  rounded non-intercepting highlights, padded focus rings and independent nested chevrons.
  Existing delegated sound and touch handling retained; native selects remain untransformed.
- 152 frontend tests pass, including expanded-state render checks. TypeScript and build
  pass; existing map bundle warning remains. No browser/physical phone verification.
- No backend, dependencies, infrastructure, preferences or data changes.

# Driving Mode responsiveness - 9 December 2026

- Confirmed sorting changed the station request key even with complete results;
  complete scopes now sort locally, while incomplete scopes request the appropriate
  server order and keep previous results with an updating label. Request cancellation
  and stale-response guards remain intact. No modal key/remount changes.
- Removed the blanket sound mute from Driving Mode; existing delegated cues and
  preferences apply. Manual location now uses Disclosure with an accessible full-width
  button, rotating chevron and padded input focus ring.
- Added direct Driving navigation on desktop and mobile (calculator remains in More).
- Device fixes stay in memory: reuse at most 30 seconds old, <=500m reported accuracy;
  visibly labelled while refreshing. Try low-power fresh fix for 5 seconds, then high
  accuracy for up to 10 seconds if necessary. Existing 2km acceptance ceiling retained.
  Ignore movement <=100m, deduplicate pending requests, invalidate on exit/manual search.
- No continuous tracking, external location service, backend changes or new dependency.
- Browser/physical Android testing unavailable; focus clipping and touch interactions
  still need phone verification. Automated coverage and final build recorded in completion.

# Driving Mode controls - 9 December 2026

- Added independently persisted Driving Mode radius (default 3 miles) and Cheapest,
  Nearest and Best nearby ordering before the four-result limit. Best nearby uses
  existing imperial MPG/refill calculations; unknown distances are not estimated.
  Incomplete server results explicitly fall back to lowest loaded prices.
- Native selects/labels bypass touch transforms; full-width native hitboxes retained.
  Location refresh has a rounded theme-aware control and ready/loading status.
- Removed public audio/motion diagnostics and debug URL shortcut; removed document-wide
  pointer tracing. Existing internal diagnostic helpers remain dormant for tests.
- Frontend build/TypeScript pass; existing map bundle-size warning remains. No physical
  Android or browser hitbox verification; exact device-specific cause remains unconfirmed.
  No backend, collection, infrastructure or dependency changes.

# Driver?s Edition checkpoint - 7 December 2026

- Stages One?Four: multi-vehicle garage with safe legacy migration; imperial range
  estimates; manual refuel log, spending/budgets/charts and full-to-full MPG; validated
  local JSON export/import with crash recovery; parked-use Driving Mode.
- Extended existing calculator defaults, savings records and milestones. Existing
  comparison baselines and timestamps are retained. v2 storage protects new records
  from older frontend tabs. No backend, API, email, security or infrastructure changes.
- Stage Five targeted review: lazy panels, memoised summaries, bounded record rendering,
  responsive intrinsic sizing, accessible chart table, form focus and listener cleanup.
  No measured performance claims or unrelated redesign.
- 144 frontend tests passed; TypeScript and production build passed. Existing large
  vector map chunk warning. No connected browser, so responsive/physical-device visual
  testing remains manual. New tests use mocked storage, no real personal data.
- Optional photographs deferred. Stopping before Stages Six?Seven for the requested
  usage check; the allowance meter is unavailable. No route provider introduced.
- Full feature, migration, backup policy and verification notes: [Driver?s Edition](DRIVERS_EDITION.md).
  Frontend-only release; no Oracle redeployment, new dependency or running cost.

# Focused recovery and loading polish - 7 December 2026

- Recovery previously aborted if stopping/removing a failed replacement raised an
  error. Now checks actual stopped state after a failed stop, preserves a stopped
  failed release under fuelscope-failed-<timestamp> when removal fails, restores the
  previous restart policy and verifies it is running. Never starts the old collector
  while a replacement is known to be running. Inventory failure can use already
  completed deployment steps. Existing Python 3.10 timestamp correction preserved.
- This establishes a code-level failure path, not the exact cause of the earlier
  production incident; live Docker logs/state were not inspected.
- Prevented initial empty-search flash; unavailable live snapshots now explain that
  unavailable prices do not mean no stations exist. Corrected loading labels.
- Existing theme/motion, PWA manifest/offline strategy and accessibility guards
  reviewed without another redesign. No demonstrated PWA defect changed.
- Tests: 9 mocked deployment tests, 128 frontend tests, TypeScript and production
  build passed. Existing large-chunk warning remains. No browser or physical-device
  testing; no live deployment. No backend application/configuration/data changes.
- Pulling the updated maintenance script applies recovery changes; no Oracle image
  rebuild is needed for this patch. Review any fuelscope-failed-* containers manually;
  they are intentionally preserved, not included in automatic retention.

# Production readiness and maintenance - 7 December 2026

- Confirmed: ordinary folder ZIPs bypass Git exclusions; stopped rollback containers
  pinned archives indefinitely; geocache/sync logs had no retention; deployment
  health accepted cached prices alone; a local DB exception could stop the collector
  task; update notifications read a stale static release manifest.
- Added tracked-source-only archive export, exact local-secret matching, scoped
  current/history security checks, key/backup exclusions and a Vite public-variable
  allowlist. The audit returned zero findings in tracked source, relevant historical
  configuration/document paths and the final generated build. This is not a complete
  secret-scanning guarantee. No real credentials were printed, edited or rotated.
- Recovery cleanup retains >=3 verified usable rollback containers, >=7 completed
  archives and all recognized points <=30 days old. Protects running containers,
  referenced image IDs/tags, mounted paths and the data volume. Dry run, integrity
  checks, serialized maintenance, disk reporting and interruption recovery added.
  Unknown, incomplete or corrupt archives remain for manual review.
- Indexed bounded cleanup: geocache/sync logs 30 days; unverified email requests
  48 hours; email observations/outbox 35 days; rate counters 48 hours. Existing
  365-day history, 35-day national data, active subscriptions and consent preserved.
  No VACUUM. Email cleanup is hourly; collector maintenance runs after a cycle and
  subtracts its elapsed time from the normal wait to preserve start-to-start cadence.
- Readiness observes regular collection, distinguishes fresh verification from
  retained-data DEGRADED status, and keeps automatic rollback for application
  failures. Graceful stop avoids false upstream errors; temporary local cycle errors
  no longer permanently kill the collector. Added safe read-only server health report.
- Reviewed existing email consent, signed token expiry/deletion, queue reservation,
  ambiguous-delivery handling, provider timeouts, escaping and rate-limit paths.
  Existing configuration, sending budget, tokens and delivery behavior retained.
  Existing shared refresh/event cleanup and uncached API/service-worker behavior
  reviewed; only demonstrated frontend defect changed: generated release notification
  polling/deduplication. No layout, map, sound or animation redesign.

Validation:
- Baseline: 57/57 backend, 118/118 frontend.
- Final backend: 74 distinct tests passed (73 in the full suite, then one additional
  read-only health/redaction regression). Targeted export tests passed again after
  exact-secret export protection. Includes mocked rollback failure/interruption,
  protected/active/shared images, integrity failures, dry runs, bounded/idempotent
  housekeeping, write contention and collector recovery.
- Frontend: 121/121 passed. Production build (including tsc -b) passed.
- Security scan and Python script compilation passed; git diff whitespace check clean.
- Existing warnings: Starlette/httpx TestClient deprecation; Vite large lazy map chunk.
- Windows / Python 3.14 / portable Node 22.23.5. Docker/SMTP/certificates mocked;
  temporary test databases only. Browser tool inventory had no connected browser.
  No interactive viewport, Linux Docker integration, Oracle TLS/timer, live email,
  database-restore or physical-phone testing was performed. Use the existing mobile
  acceptance checklist before release; frontend contract tests are not visual tests.

Changed files:
- .gitignore, .dockerignore, README.md
- backend/database.py, backend/housekeeping.py, backend/service.py, backend/main.py,
  backend/email_alerts.py
- scripts/update_oracle.py, scripts/server_health.py, scripts/security_check.py,
  scripts/export_project.py
- frontend/src/App.tsx, frontend/src/release.ts, frontend/vite.config.ts
- backend/tests/test_maintenance.py, backend/tests/test_oracle_update.py,
  frontend/tests/release-update.test.mjs
- docs/MAINTENANCE.md, docs/ORACLE.md, docs/ALERTS.md, docs/PROGRESS.md

Manual follow-up: review/commit/push, deploy the Oracle backend through the existing
update script, verify fresh collection and health, review retention dry run before
manual cleanup, check actual Nginx/Certbot/restart/log policies. Keep encrypted
recovery copies outside the VM; routine off-server copying is not automated.
If the credential-bearing ZIP was shared, rotate Fuel Finder credentials manually.
Do not rotate the email signing secret without a separate incident response plan.
No production access, commits, pushes, real email or paid services were introduced.
See docs/MAINTENANCE.md for exact commands, limitations and recovery procedures.

# Comparison mobile overflow patch - 7 December 2026

- Constrained comparison and related Smart Savings intrinsic grid widths; names,
  addresses, definition-list values and form controls can shrink/wrap. Kept remove
  controls visible and stacked comparison actions at <=360px. Desktop columns retained.
- No new clipping rule, calculations, themes, animations or backend changes.
- Validation: 7 panel/markup tests and 1 responsive CSS-contract test passed;
  TypeScript and production build passed (existing bundle warning). Contracts cover
  320/360/390/412px; no connected browser or physical phone was available, so rendered
  viewport sizing still needs a phone check. Oracle redeployment is not required.

# Audio reliability and useful driving features - 7 December 2026

- Fixed unbounded AudioContext resume queue blocking and reuse of closed contexts.
  Added bounded recovery, context-owned cleanup, stale-cue expiry and local audio
  diagnostics. The palette, gain, preferences and existing animations are unchanged.
- Local map search frames nearest choices plus the cheapest station; local groups
  use size-aware collision checks with compact clusters. National clustering and
  one-click station choices remain available. Ordinary polling does not reframe.
- Added complete-result station filters and a lazy two/three-station comparison,
  reusing My Garage and Smart Savings. National samples are not filtered as if they
  were complete; notification baselines and national averages remain independent.
- Added verified yesterday/7-day/30-day trend comparisons, additive station-set
  coverage metadata, coverage caveats and a View price trends action. Existing
  history is preserved; missing coverage is not backfilled. Oracle update required.
- Improved compact collection status labels. BP artwork and Trip Mode remain
  deferred pending verified redistribution terms / a sustainable routing arrangement.
- Validation: 117 frontend tests and 57 backend tests passed, including mocked email
  tests. New comparison/filter panel markup checks also passed. TypeScript and Vite
  production build passed; existing large-bundle and Starlette deprecation warnings
  remain. Final verification is recorded in the task completion report.
- No connected browser or physical phone was available. No rendered viewport, touch
  gesture or real-device audio validation is claimed. No paid services, new
  dependencies, production data edits, credentials changes, commits or deployments.

See [release details, limitations and deployment commands](FEATURES_2026_12.md).

# Focused mobile feedback adjustment - 5 December 2026

- Samsung diagnostics supplied by the user establish that current code and Web
  Animations work; ordinary feedback was too subtle and departing elements vanished.
- Touch press now reaches 0.91 scale over 90ms. Release uses a 300ms ease-in-out
  bounce through 1.035; icons use a 320ms scale/rotation response. Text-only buttons
  retain the button feedback without missing-icon diagnostic noise.
- Touch-only state suppresses competing CSS transforms/animations; desktop hover
  rules and Leaflet marker positioning are preserved. No sound changes.
- A short-lived child-list observer transfers feedback once to a visible destination
  navigation control if React removes the original. Navigation is never delayed;
  no cloned controls or page animations. Cleanup handles rapid taps, cancelled
  gestures, reduced motion and component teardown. Non-control pointer logs filtered.
- Validation: 8 mobile-interaction and 5 diagnostic/release tests passed; TypeScript
  and final production build passed (existing bundle-size warning only). Physical
  Samsung playback still needs confirmation after deploying this
  frontend. No backend/Oracle changes, dependencies or deployment performed.

# Release quality and local phone diagnostics - 5 December 2026

Completed in this patch:
- Optional Settings > Animation diagnostics and `?debug=motion` entry point.
  Shows running build, motion preferences, pointer delivery, listener installation,
  Web Animations/independent-scale support and animation lifecycle. Samples computed
  transforms, scale, geometry and DOM attachment across frames. Independent button
  and icon movement tests isolate delegated feedback from browser rendering.
  Tracing is local, bounded, opt-in and cleans up listeners/animation frames.
- Public per-build release identifier and same-origin manual deployed-version check.
  Release metadata is not cached; theme initialization revalidates. Existing service
  worker caches only the offline page. No forced reload or added polling loop.
- Smart Savings binds entered road mileage to its comparison, rather than silently
  applying it when the candidate, reference, fuel, journey or origin distances change.
  Ordinary price polling preserves matching mileage. Added clearer net-saving outcomes
  and removed directions to fictional demo stations. Existing maths/defaults retained.
- National chart area now uses matching theme surfaces and text inside the amber
  sign, fixing light-theme contrast. Narrow-screen controls wrap; LED prices unchanged.
- Added canonical/sharing metadata using existing local branding; corrected an invalid
  character in the animation preference help text. Security headers preserved.

Validation:
- Frontend suite: 103 passed, 0 failed, 0 skipped. Includes new diagnostic lifecycle,
  release validation, comparison mileage, demo-directions and rendered Settings tests.
- Production build / TypeScript: passed. Existing large-chunk warning remains for
  application/chart/vector-map bundles; no new dependencies were introduced.
- Tests are Node logic/DOM mocks and server-rendered markup, not a real browser.
  No connected browser was available. Production fetch also failed in this environment.
  Samsung/Chrome/iPhone rendering, gesture playback, actual audio and before/after
  screenshots remain unverified. No measured FPS or physical-phone fix is claimed.
- Samsung animation root cause is NOT established. Existing ordinary touch playback
  is retained and instrumented, not speculatively replaced again. Follow
  [the phone diagnostic procedure](MOBILE_DIAGNOSTICS.md) after frontend deployment.

Scope and deployment:
- Frontend-only; Oracle redeployment is not required for this patch. No backend tests
  rerun because backend files are unchanged. No government requests, secrets, email
  delivery, database records, security policies or verification files were changed.
- Existing map, notification deduplication, sound preferences, onboarding and personal
  features retained. Full visual redesign, Trip Mode and speculative map/sound rewrites
  were deliberately not started. Nothing committed, pushed or deployed by this task.

# Experience and national statistics update - 4 December 2026

Completed:
- Touch feedback now uses Web Animations for a 100ms press and 220/320ms
  button/icon release. React className changes no longer erase the animation.
  Programmatic scrolling after navigation no longer cancels a completed tap;
  actual touch dragging, cancellation, hidden tabs and teardown cancel cleanly.
  Map marker container transforms remain Leaflet-owned. Existing desktop hover
  behaviour, palette and sound preferences remain in place.
- Added persisted Interface animations under Settings > Appearance (on by default
  for existing preferences). Pre-paint initialization applies the saved choice;
  device reduced motion always wins. Settings reports when that device preference
  is active. Disabling motion cancels touch animations and suppresses decorative
  CSS transitions, number-control feedback and overlay exit delay.
- First-time welcome guide offers explicit location, manual town/postcode search
  or UK browsing. No automatic geolocation. Seen state stays local; returning
  users and email action links skip automatic onboarding. More > Quick start
  makes the guide available on demand. Manual search focuses the real search input.
- More > UK Fuel Prices now includes a lazy-loaded dashboard using the existing
  statistics endpoint and Recharts. Shows national average history, qualified
  24-hour/seven-day changes with endpoint station counts and times, latest
  collected low/high prices (including tied count), and an accessible data table.
  The compact amber homepage board is retained. Added a plain-language explanation
  of eligible stations. No homepage dashboard clutter or extra polling loop.
- Backend statistics extension reads existing uk_observations and current cached
  stations. No schema/data migrations, writes, collection changes or upstream calls.
  Actual hourly endpoint observations are returned; missing intervals remain null
  chart gaps. Trends require positive eligible counts, valid recorded averages,
  gaps no longer than ten minutes and a fresh final snapshot. Station membership
  can vary and is explicitly disclosed. Existing response keys remain compatible.
- Ordinary desktop interaction gain reduced from .45 to .36; touch .45 and
  notification/confirmation levels unchanged. Saved volume is unchanged. Preview
  and playback share the same calibration and existing overlap suppression.

Verification: 98 frontend tests and all 54 backend tests passed; TypeScript/Vite
production build and git diff whitespace checks passed. Tests exercise animation
API calls, duration/cancellation, React-class replacement and navigation scrolling,
settings migration, welcome persistence, history gaps/freshness, price extremes,
existing maps, notifications and mocked email flows. Existing geometry checks cover
phone/tablet portrait/landscape sizes. No connected browser or physical phone was
available: visual execution, clipping, all-theme appearance and Samsung loudness
are NOT verified. No real emails, production data changes, commits or deployment.
Existing warnings: large MapLibre chunk; Starlette TestClient/httpx deprecation.

Deferred: regional comparisons (no validated regional field); Trip Mode; unrelated
feature rewrites. Routing research: https://routing.openstreetmap.de/about.html
requires at most one request/second, no heavy usage, attribution and a valid user
agent/referrer; routes are logged. A responsible public integration needs shared
rate limiting/cache and clear route privacy before release. No placeholder Trip
controls or third-party routing requests were added.

Deployment: frontend updates via the existing Cloudflare/GitHub workflow when the
user approves publishing. The extended dashboard needs a backend code update;
from the updated Oracle checkout run `sudo python3 scripts/update_oracle.py`.
Existing backup/health/rollback handling is unchanged. No new environment variables
or database migrations. With the old backend the board still works, while extended
history/range figures are unavailable.

Samsung smoke test: in Settings > Appearance check Interface animations and the
reported device reduced-motion status. Tap Search/Saved, fuel buttons, bookmarks,
Settings sections and map controls; release should show a brief icon response.
Try a long press, cancelled swipe and fast taps; no stuck animation. Test the guide
via More > Quick start, then postcode/location, sheet collapse/expand, reopening
station/cluster choices, UK dashboard fuel switching, and AMOLED/light themes.

Changed files:
- Frontend interaction: touchFeedback.ts, settings.ts, sounds.ts, formFeedback.ts,
  App.tsx, advanced.css, public/theme-init.js, SettingsPanel.tsx, Overlay.tsx.
- Welcome: welcome.ts, components/Welcome.tsx.
- Dashboard: components/UKPriceBoard.tsx, components/UKDashboard.tsx;
  backend/statistics.py (read-only statistics extension).
- Tests: experience.test.mjs, mobile-interactions.test.mjs, ui-polish.test.mjs,
  backend/tests/test_statistics.py. Documentation: this progress record.

# Final mobile interaction fixes - 4 December 2026

- Fixed repeated cluster opening: desktop choices now use an independent Leaflet
  popup instead of attaching a competing marker toggle handler on every click.
  Mobile choices reuse the accessible, scrollable Overlay with retailer logos,
  prices, straight-line distances, details and Directions. The chooser reads current
  result records, including fuel changes. Demo directions remain unavailable.
- Panel navigation queues reopen requests while asynchronous browser history closes
  a panel. Closing panels clears stale station highlighting. Station selection uses
  panInside so an already visible marker does not unnecessarily recenter the map.
- Successful explicit device/town/postcode selection reveals the half-height sheet,
  including repeated searches at the same coordinates. Polling never increments
  this request token and never overrides a subsequent manual collapse.
- Collapsed results are header-only (64px); removed the preview-height reservation.
  The full Cheapest Nearby card and its calculator, saving, hours and email actions
  remain in expanded results. Clip and transform transitions stay synchronized;
  clipped content stays rendered through collapse, inert when collapsed. Corrected
  CSS specificity so later theme transitions cannot disable sheet movement. Arrow
  stepping uses current state even during quick taps; drag cancellation snaps back.
- Individual local markers always show the existing permitted logo or readable
  retailer badge beside the price, using the same 102x36 collision footprint.
  Lowest-price stars, national clustering and all eligible choices remain intact.
  BP resolves correctly; no permitted local Helios asset exists. Its neutral BP
  badge remains, as documented in public/assets/brands/README.md.
- Settings clicks hold their chosen section through smooth scrolling and clamped
  endpoints on short pages. Manual scrolling releases that intent. Navigation uses
  the actual overlay viewport and sticky-header offset, without added empty space.
- Delegated touch-only press feedback survives brief taps and clears on movement,
  cancellation, scrolling, blur, hidden tabs and unmount. Reduced motion is respected;
  desktop hover, creator/refuelling and price-board animations are unchanged.
- Existing conservative audio category gains, volume preferences, mute controls and
  playback deduplication were reviewed and retained. No audio gain increase.

Validation: all 95 frontend tests passed; TypeScript and Vite production build passed;
Git whitespace checks passed. Added mocked interaction/history regression tests,
Settings scroll tests, marker/source checks and server-rendered chooser checks.
Existing geometry tests cover phone/tablet portrait and landscape sizes including
320, 360, 390 and 412px. These are not visual or physical-device tests. Browser tooling
reported no connected apps/browsers, so device location prompts, rendered overlap,
touch dragging and appearance across AMOLED/dark/light still need a browser smoke test.
The existing large MapLibre chunk warning remains; no new dependencies were added.
Frontend-only: no backend/database/security/email/deployment files changed. Oracle
redeployment is not required. No commits, pushes or deployments were performed.

# Advanced interaction polish - 4 December 2026

- Nearby searches use compact 102x36 logo/price or 76x36 price-only markers, depending
  on zoom/density. Collision spacing matches icon dimensions; local grid groups use
  actual member centres rather than fixed cell centres. Every member remains present.
  Complete local clusters open their station selector on the first click, with retailer
  badges/logos, exact prices, straight-line distances, details and Directions. Popup
  dimensions/pan padding account for mobile controls and sheet. Demo directions omitted.
  National server clustering, UK bounds, selected radius, existing initial radius fit,
  manual camera movement and five-minute collection remain unchanged. No new APIs.
- Delegated sound coverage now includes ordinary enabled buttons, navigation, More,
  disclosures, dropdown changes and checkbox/radio changes. Event identity prevents
  duplicate Leaflet/React delegation; existing priority coalescing prefers explicit
  action cues. Close sounds occur at the close request, not again after history exit.
  Typing/range input stays silent; a changed slider can sound once on release/key-up.
  Search/location retain completion cues. Preview buttons remain explicit auditions.
  No gain, volume, palette, master/category mute or default preference changes.
- Settings tracks sections within .overlay-content using a single scheduled frame,
  passive scroll listener and ResizeObserver, all cleaned up. It handles short final
  sections, moves a shared indicator and reveals the active category horizontally.
  Category clicks still scroll/focus locally without URL or history changes.
- Audited installed Lucide output (including ellipsis circles and gauge paths).
  Added bounded hover/press motions for primary/More/navigation/map/action icons.
  Hover effects require hover/fine-pointer support; reduced motion remains respected.
- Native checkboxes have animated checks/backgrounds, retained labels/keyboard/focus
  and forced-colour fallback. Volume has a filled track, themed thumb and immediate
  percentage feedback. Number inputs retain immediate values with focus and keyboard
  step feedback; no fabricated/interpolated fuel prices.
- Existing theme keys/persistence retained. Added material/depth/radius/edge/control
  tokens across headers, panels, recommendations, navigation, markers and forms.
  Forest uses neutral luxury surfaces/champagne accents; Ember uses warm charcoal,
  copper and restrained violet; other palettes retain their individual directions.
  Previews share actual palette tokens. Runtime browser theme-colour now reads CSS,
  fixing its stale hardcoded colours relative to the pre-paint script. AMOLED stays black.
- Browser favicon SVG/16px/32px PNG now transparent with the original pump/pin symbol.
  PWA maskable and Apple icons keep opaque backgrounds; fixed resampling edge alpha.
  Verified corner alpha is 0 for browser favicons and 255 for maskable/Apple PNGs.
- Added original decorative SVG toolbar car/road/pump. It is absolutely positioned only
  when measured spare desktop space exceeds 220px and width exceeds 1200px. It never
  shifts controls, is hidden on mobile, pauses in hidden tabs, and respects reduced
  motion. It does not report a journey, live status or collection progress. Existing
  creator and About animations remain unchanged.
- Validation: 89 frontend tests passed; TypeScript and production build passed. New
  tests cover scroll/last-section/navigation-strip decisions, local collision/member
  preservation, one-click cluster policy, sound coverage/delegation/slider release,
  transparency sources and control/motion constraints. Existing national map, sound
  categories, notification deduplication, theme migration/contrast, geometry and SSR
  component tests passed. Initial new test import failure corrected before final run.
- No connected browser available: no live desktop/mobile screenshot, gesture, physical
  audio/haptic or end-to-end popup testing claimed. Existing large vector-map bundle
  warning remains. Optional Motorsport/Classic Dashboard themes not added. The initial
  radius-fit camera behaviour was deliberately retained rather than cropping results.
- Frontend only. No backend/Oracle, database/history, credentials, email delivery,
  collection schedule, upstream requests, security policy or Search Console changes.
  No push or deployment. No Oracle redeployment required.

# Small maintenance pass - 4 December 2026

- Inspected scripts/update_oracle.py: no archive retention existed. Added conservative
  post-success retention: keep 30 days plus the newest seven recognised completed
  archives; retain every backup referenced by an existing rollback container or
  container image. Preserve legacy/incomplete/unrecognised archives, symlinks, hard
  links and Docker mount paths. No recursive deletion, container/image pruning or
  live-volume operations. Inventory failures prevent cleanup. Cleanup failures do
  not roll back a healthy deployment.
- Added read-only --backup-retention-report and explicit --prune-backups commands.
  Old rollback containers and their archives can still accumulate intentionally;
  retiring them remains manual. Existing legacy archives are not automatically deleted.
- Reviewed App refresh effects, the shared refresh clock, UKPriceBoard and PriceChart
  request cleanup. Notifications editor already fetches only when open; alert monitoring
  is separate required work. Interval, visibility/online listeners and inspected
  request controllers have cleanup. No confirmed redundant request/leak warranted
  changing frontend behaviour within this small maintenance scope.
- No console issue was reproduced; browser profiling and a wider warning audit were
  not attempted. No frontend, design, sound, animation, map, theme or icon changes.
- Existing functionality remains Smart Savings, local Garage/refuel tracking/quiz,
  opt-in haptics, live comparison/maps, local alerts and server email subscriptions.
  Current UX fixes and icon/theme work are recorded in the previous entries below.
- Validation: 5 deployment-script tests passed with mocked Docker, covering update
  failure rollback, retention references, recent archives, mounted/unknown/legacy
  preservation, dry-run and fail-closed inventory. Initial sandbox test attempt hit
  Windows temp-directory permissions; rerun outside the sandbox passed. No Docker
  commands, real deletions or deployment were performed against Oracle.
- Backend application, credentials, database history, security policies and email
  functionality unchanged. No image redeployment/restart needed; update the maintenance
  script in the Oracle checkout when ready. See docs/ORACLE.md. No commit/push/deploy.

# Premium interaction and bug fixes - 3 December 2026

- Settings category links previously changed the URL fragment, creating browser
  history entries that conflicted with the panel history/popstate handler. Replaced
  them with typed buttons that scroll within Settings and focus the section legend,
  respecting reduced motion. No URL/history mutation. Sticky categories have an
  animated active underline. Close, Escape, backdrop and Back remain intentional.
- The featured Cheapest Nearby station is excluded only from the following list
  rows while its full card is rendered. Counts, original result arrays, tied stations,
  sort order, map markers and all recommendation actions remain available. Saved and
  nationwide results retain the full list. No prices or backend responses changed.
- Savings Milestones now uses a reusable accessible Disclosure: icon, title and
  right-aligned rotating chevron; grid expansion/collapse and inert closed content.
  Other native disclosures progressively animate where details-content is supported.
- Touch settings and navigation are hidden without maxTouchPoints > 0 and a vibration
  function. The playback guard uses the same test. Preferences are preserved, remain
  off by default, and no vibration occurs during passive gestures.
- Shared motion.css defines 180-260ms panel, page, control, icon and price transitions.
  All overlays use guarded 200ms exits with cleanup, reduced-motion instant close,
  unique heading IDs and inert exiting content. Dragging from inside to the backdrop
  does not dismiss a dialog. Email confirmation close uses the same exit controller;
  its verification/unsubscribe request logic and tokens are untouched.
- Vehicle/refuel delete confirmations now use themed native-dialog overlays instead
  of browser confirm boxes. Confirmation actions run after their exit completes.
- Theme keys, labels and migration preserved. More distinct graphite/navy, emerald,
  warm sunset, aurora and arctic surfaces with restrained gradients and previews.
  AMOLED retains pure-black main/dialog surfaces. Updated the pre-paint theme colours
  to avoid a mismatched initial paint. No new themes or architecture.
- Original fuel-pump/location-pin icon: SVG, 16/32px PNG favicons, 192/512px application
  PNGs, opaque 180px Apple icon and separate safe-area 512px maskable icon. Reproducible
  generator: frontend/scripts/generate-icons.ps1 (built-in Windows System.Drawing).
  No third-party artwork, font, remote image service or runtime dependency.
- Validation: all 82 frontend tests passed; TypeScript and Vite production build
  passed. New coverage: category scrolling/markup, overlay exit timing/cleanup,
  duplicate-row presentation, disclosure accessibility, haptic detection, motion
  constraints and PNG/manifest sizes. Existing palette contrast, preference, map,
  notification, refresh, sound and responsive geometry tests passed. No test errors.
- Reviewed the generated 192px icon image. Browser inventory had no apps/browsers,
  so actual browser layouts, gestures, focus restoration and physical haptics remain
  manual checks. Server-rendered component checks are not browser interaction tests.
  Existing >500kB vector-map chunk warning remains. Native select menus stay native;
  browsers without details-content support retain instant native disclosure fallback.
- Optional extra themes, further bottom-sheet retuning and continuous decorative
  animations were not added. The existing sheet/map/creator animation remain intact.
  Existing sound levels unchanged. No backend, database, API collection, CSP,
  Search Console ownership file, credentials or Oracle changes. No push/deployment.
  Frontend-only Cloudflare Pages release; Oracle update not required.

# Smart Savings and personal features - 3 December 2026

- Calculator now has optional Smart Savings alongside the preserved Quick estimate.
  Named comparison defaults to the nearest loaded eligible station when distances
  exist. UK imperial MPG, total extra driving miles or explicitly labelled straight-line
  round-trip proxies produce gross/net estimates, fuel consumption and break-even
  distance/refill quantities. Existing-journey detours require entered extra mileage.
  Best Value is an optional ordering inside Smart Savings, not a new backend sort.
- More > My Garage stores one editable/deletable vehicle locally. Its MPG and refill
  prefill both calculators. An explicit button applies its fuel to search; comparisons
  otherwise retain the active search fuel and explain a vehicle-fuel mismatch.
- More > Savings Tracker records only explicitly confirmed completed visits. Includes
  actual paid price/litres, a named alternative, travel fuel cost, source timestamps,
  corrections/deletion, net totals, monthly totals, biggest estimate and five milestones.
  Duplicate same-station/fuel/day entries are rejected; edit that day's entry instead.
  Estimates can be negative. A progress gauge and reduced-motion-aware icon entrances
  are included without new popups or background sounds.
- More > Fuel Price Quiz uses only /statistics/uk on explicit Start. Requires a live,
  successful collection within 15 minutes, freezes the displayed one-decimal average
  and collection timestamp, persists the first start/answer per UK day and fuel, and
  tracks guessing error. Never creates a quiz from demo/missing/stale figures.
- Optional haptics in Settings > Touch, default off, with capability/error handling and
  duplicate pulse suppression. Only saving, recording and quiz completion trigger it.
  Existing sound defaults, volume, palette and notification deduplication are unchanged.
- About car headlights respond to tap or keyboard, retaining existing animation,
  visibility pausing and reduced-motion support. About privacy text includes the new
  local records. No coordinates are stored by these features.
- New secondary panels are lazy loaded and use scoped CSS with single-column phone
  forms, bounded selects, wrapping actions, existing theme tokens and overlay Back.
- Validation: all 75 frontend tests passed (10 new tests), TypeScript compilation and
  production build passed; git whitespace check passed after removing one trailing space.
  Existing >500kB vector-map chunk warning remains. Existing responsive geometry tests
  pass; no connected browser was available for rendered mobile/desktop screenshots,
  click-through checks or physical-device haptic testing. These remain manual checks.
- No backend, credentials, database, email, CSP, collection, map or deployment changes.
  No new dependencies. No push/deploy. Frontend release only; Oracle update not needed.
- Guide and calculation assumptions: docs/PERSONAL_FEATURES.md. Optional milestone
  sounds and additional friendly messages were omitted to keep feedback unobtrusive.

# Final comfort refinements - 3 December 2026

- Softened the existing sound palette rather than replacing it: everyday cue lengths
  shortened 25%, upper partials/noise reduced, low-pass cutoff reduced to 4.2kHz.
  Master gain is 0.8, with separate 0.45 everyday / 0.65 confirmation / 0.8 notification
  gains. Preview and playback share the same gain path. Existing chosen volume remains
  untouched; new users default to 15% desktop / 30% coarse-pointer mobile, muted.
- Removed generic click, change and submit sounds; tagged controls, meaningful
  navigation and explicit action cues remain. Sheet dragging is silent. Startup stays
  opt-in. Queue coalescing, category switches and the Preview/Apply workflow retained.
- Mobile UK board now shows E10 / E5 / B7 together in a responsive three-column LED
  layout. Actual counts, units and collection time remain visible. Recorded lows and
  methodology use a native disclosure; desktop keeps the full presentation. No changes
  to statistics fetching, rounding, partial-history labels or refresh behaviour.
- Server clusters previously skipped client collision detection. They now pass through
  weighted decluttering using the same dimensions as Leaflet markers. Aggregate counts,
  minima and bounds are preserved even when backend member lists contain only samples.
  Incomplete clusters can zoom to 19 before showing explicitly labelled sampled lists.
- My Location collapses the mobile sheet to its preview and fits the chosen radius
  after layout, reserving preview space before new results arrive. Polls do not refit.
  Added a small theme-aware star to all equal-lowest individual markers.
- Removed duplicate postcode presentation from recommendations and station details.
  No local BP artwork was available; kept its neutral badge. The PWA already has a
  graphite manifest fallback and live theme-color updates; no further speculative
  system-navigation changes were made. OS behaviour remains outside website control.

Validation: 65 frontend tests pass, including sound defaults, preview/playback gain
parity, sampled server aggregates, changing-zoom collision bounds, and postcode
matching. TypeScript and final Vite build passed; existing MapLibre chunk warning
remains. No browser surfaces were available, so actual 320/360/390/412px and desktop
screenshots, touch gestures and physical speaker loudness were not verified. Existing
mobile geometry checks are automated logic tests, not rendered-device tests.

Frontend only. No Oracle redeployment required. No backend, credentials, database,
email behaviour, creator animation, security headers or deployment changes. No commit,
push or deployment performed. Optional retailer artwork remains deferred.

---

# Mobile preview, map controls and sound refinement - 3 December 2026

## Completed

- Replaced the original low-frequency, attenuated cues with 19 original layered
  contact/chime sounds. Fundamental frequencies now target small speakers; transient
  texture, harmonics, pitch movement and short reflections are generated locally.
  Normalised sample peaks are 0.62 for clicks and 0.76 otherwise, followed by a 0.9
  master gain and gentle peak compression. User volume remains linear and preserved.
  These are signal-level design changes, not a claim of measured phone loudness.
- AudioContext and generated buffers are reused. Suspended contexts wait for permitted
  interaction/resume; mute cancels pending requests. A priority queue coalesces bubbled
  events, limits rapid cues, and fades the previous voice before replacement.
- Settings adds independent interaction/notification switches, master mute, staged
  volume/preferences with Preview and Apply, and an expandable sound library. Explicit
  previews work while muted without enabling automatic sounds. Old master/volume
  values migrate unchanged. Added navigation, station, recovery and update cues;
  recovery/update sounds use the existing genuine-transition/deduplication paths.
- The collapsed mobile sheet can now contain one rounded Cheapest Nearby preview with
  retailer, prominent price, real straight-line distance, Directions, Details & savings
  and dismiss. Details expands the existing recommendation, retaining estimates,
  timestamps, hours, saving and email. Dismiss lasts for the current area/fuel session.
  New prices update silently. Short viewports use the compact count/lowest summary;
  the full recommendation remains accessible by expanding. Saved stations still opens
  the list. Search preserves the chosen sheet position.
- Right-edge mobile map controls use small visual buttons within 44px touch targets.
  Current location and vertical zoom appear when there is room. A scrollable Map tools
  menu preserves zoom, location, Reset UK and Fit results in tighter spaces. The sheet
  publishes overlay-only measurements during dragging; no camera changes, React
  application updates, map resizes or API requests are caused by dragging.
- Mobile station markers are 104x38 pills, clusters 96x38, with 24px logos and an
  unbiased minimum-price accent. Local clustering spacing shrinks accordingly; all
  eligible stations remain represented. Existing marker reuse and raster fallback stay.
- Reduced search/filter height, compact sheet toolbar, floating margins, rounded
  recommendations, simpler navigation active states and Settings section shortcuts.
  Themes, creator credit, reduced motion and original refuelling illustration retained.
- Found a hard-coded blue PWA manifest theme colour. Its fallback now uses graphite;
  the existing live theme-color meta update and surface-backed body/safe areas remain.
  Installed apps may need their manifest to refresh; OS/browser chrome varies by device.

## Changed files

- frontend/src/soundPalette.ts, sounds.ts, settings.ts
- frontend/src/components/SettingsPanel.tsx
- frontend/src/components/BottomSheet.tsx, CheapestPreview.tsx (new)
- frontend/src/components/StationMap.tsx, MobileMapTools.tsx (new)
- frontend/src/mobile.css, mobileLayout.ts, App.tsx
- frontend/public/assets/manifest.webmanifest
- frontend/tests/sounds.test.mjs, mobile.test.mjs, premium.test.mjs
- docs/PROGRESS.md

## Verification and release

- All 60 frontend tests pass, including independent categories, migration, explicit
  muted previews, overlap/deduplication, suspended-context recovery and mute races.
  Sample tests cover finite, distinct, non-clipping cues at 22.05/44.1/48kHz.
- Mobile geometry tests cover 320-430px phone sizes, tablets, both orientations,
  measured preview height and control-space bounds throughout sheet dragging. These
  are logic checks, not rendered screenshots or real touch tests.
- TypeScript and final Vite production build passed; existing lazy MapLibre bundle
  size warning remains. No dependencies added; git diff whitespace check passes.
- Browser inventory was empty. Physical phone audio loudness/quality, actual layouts,
  dragging/pinch gestures, live map console/network output and email form interactions
  could not be visually/audibly verified. Manual Android/iPhone and desktop checks are
  still required before production release. No real emails were sent.
- Backend, collection, credentials, database/history, Brevo, Google verification,
  security headers and deployment scripts remain unchanged. Frontend-only release:
  **no Oracle redeployment or restart required**. No commit, push or deployment made.

---

# Mobile refinement - 3 December 2026

## Implemented

- Isolated mobile styles in `frontend/src/mobile.css`; desktop layout and theme
  tokens retained. Phone portrait and short, coarse-pointer landscape layouts use
  safe-area padding, dynamic viewport sizing, larger targets and a compact bottom nav.
- Results sheet now has collapsed, half and expanded positions, a count/lowest-price
  summary, pointer capture, separate content scrolling, keyboard controls and two
  explicit expand/collapse buttons. A locally stored position is restored safely.
  Opening Saved or choosing a new area reveals a collapsed list. Offline/unavailable/
  delayed status remains visible in the compact header. Dragging changes transforms
  in animation frames, not application state or map dimensions on every pointer move.
- Search, fuel and radius controls have consistent 44-48px targets. VisualViewport
  listeners keep search suggestions/dialogs usable with the keyboard; choosing a
  result blurs the search input. Keyboard handling doesn't explicitly resize the map.
- Cheapest Nearby prioritises logo/name/price, straight-line distance and directions.
  Fill estimates, savings, original timestamps, hours, ties, save and email actions
  remain available under the mobile disclosure; desktop content remains expanded.
- Station rows wrap names, keep prices separate and use non-overlapping 44px actions.
  Notification, email, calculator, settings and details layouts have mobile spacing,
  natural scrolling and a visible back control. Existing sounds/animation/theme logic
  and reduced-motion handling retained.
- Compact 124x44 mobile map markers keep their Leaflet anchor/dimensions aligned;
  desktop markers retain 140x48 dimensions. Marker instances are reused. Explicit
  fit/select actions account for search controls and current sheet occlusion. Moving
  the sheet never changes the map camera or requests data. Attribution stays visible.
- Confirmed installed MapLibre **6.20.0** uses `setMissingStyleImageResolver`, as
  required by the [official migration guide](https://maplibre.org/maplibre-gl-js/docs/guides/v5-to-v6-migration-guide/#styleimagemissing).
  Replaced the transparent wood-pattern fallback with a small original woodland
  texture; a tested shared resolver registers known images and leaves unknown missing
  images observable. No warnings/security controls are globally suppressed.

## Verification and limitations

- All **54 frontend tests passed**, including 7 new mobile/resolver tests. Existing
  fuel-switch races, notification deduplication, refresh recovery, saved-station
  startup, themes, sound preferences, image assets, CSP and service-worker checks pass.
- TypeScript and Vite production build passed. Existing lazy MapLibre chunk-size
  warning remains. No dependencies added.
- Geometry tests cover 320, 360, 375, 390, 412, 430 and tablet dimensions, both
  orientations, storage failure, three snaps, camera insets and keyboard/pinch cases.
  These are logic tests, **not rendered layout or device tests**.
- No browser surface was available in this session. Desktop/mobile screenshots,
  touch/pinch feel, actual keyboard/safe-area behaviour, live tile console output and
  notification/email form interaction remain manual verification before release.
  No live email, production server or upstream Fuel Finder request was used for testing.
- Backend, data, credentials, collector, deployment scripts, headers, service worker
  and Google verification file are unchanged. **No Oracle/backend update required.**
  Deploy only the frontend through the existing Cloudflare Pages workflow after
  review/approval. No commits, pushes or deployments were performed.

---

# FuelScope automotive interface release - 3 December 2026

## Completed

- Identified and removed movement-time MapLibre resize calls, redundant camera jumps,
  whole-layer marker clearing, per-row Intl formatter creation and avoidable station
  renders. Reused marker instances by station/member identity, updating only changed
  position, presentation and selection. Cluster work waits until movement settles.
- Added fractional wheel/button zoom using Leaflet's public camera API. GL follows the
  same camera without CSS canvas zoom transforms. Native touch zoom, UK constraints,
  attribution, OSM fallback and the installed MapLibre v6 resolver API remain. Only
  known missing circle/wood assets are resolved; unknown warnings are not suppressed.
- Reused unchanged station/cluster records and memoised list rows/map/recommendation
  calculations. Skipped repeat area-history parsing and saved-watch writes on unchanged
  snapshots. Lazy-loaded secondary panels. Mobile sheet drag updates a transform in
  animation frames, committing React/layout state only at snap points.
- One shared 60-second visible/online refresh clock now handles tab visibility and
  connectivity recovery. Removed the board's separate interval. Search and selected
  off-list details refresh from cached backend APIs; out-of-order/older responses are
  rejected. Prior viewport results stay visible with an updating label during panning;
  fuel and area changes cannot reuse incompatible prices. Selected station/map/search
  state survives polling. Only one UK board is mounted when its overlay is open.
- Notifications now default to Activity with separate Price alerts and Email alerts
  sections, compact rows, filters, unread/read/dismiss actions and a clear-history
  confirmation. Removed the public test button and promotional empty-state copy.
  Existing persistent event deduplication and independent comparison histories remain.
- Replaced duplicate toast timers with one tested lifetime controller: 3/4/5.5/7.5-second
  defaults, hover/focus/hidden-page pause, single exit and cleanup. Low-accuracy location
  is still rejected; its concise inline message dismisses automatically and never
  enters notification history. Offline/stale data remains in the persistent status area.
- Refined header/search, prices, station actions, saved rows, details, calculator,
  recommendations, notifications, settings and email surfaces. Fixed overlapping row
  save/email controls. Fill estimates are a compact disclosure. Seven flat, restrained
  palettes plus System are defined in themes.css; legacy preference keys migrate safely.
  External self-hosted pre-paint bootstrap applies the theme without weakening CSP.
- UK sign stays amber, with a finite low-intensity segment power-on sequence and keyed
  affected-digit transitions. No invented digits or continuous blinking. Actual prices
  remain the accessible text; partial-history labels and source timestamps are intact.
- Original audio now uses cached, locally synthesised damped resonators, short filtered
  contact noise, smooth envelopes and subtle early reflection. No external assets or
  audio services. Semantic arbitration, mute/volume, interaction-gated startup, context
  reuse and fading replacement remain. Settings includes a warning preview as well.
- Email interface uses plain labels and constrained confirmation icons/wordmark. HTML
  templates highlight exact prices and familiar fuel names; both HTML and plain text
  format collection/retailer timestamps in Europe/London, with seconds and GMT/BST.
  Added first-party tzdata for Windows/minimal Linux timezone availability. Existing
  subscriptions, tokens, consent, expiry, 90-email budget, outbox and delivery behavior
  remain unchanged. No real emails sent in this session.

## Retailer artwork blocker

All 12 existing locally credited assets remain. BP Helios, Shell Pecten and current
Morrisons artwork were researched using official sources but suitable redistribution
permission was not established. No invented/reconstructed or remotely hotlinked logos
were added. The Shell wordmark and honest BP/Morrisons badges remain. Exact sources,
restrictions and the action needed are in public/assets/brands/README.md.

## Verification and limits

- 47 frontend tests passed, including refresh recovery/coalescing, stale result rejection,
  independent notification histories, toast timing/cleanup, stable marker identity,
  fractional zoom convergence, known missing-image data, theme migration/bootstrap,
  numerical 4.5:1 contrast for text/muted/accent on main surfaces, and audio generation/
  scheduling/cache tests. Existing branding, direction, estimate, PWA and API tests pass.
- 48 backend tests passed, including mocked email verification/unsubscribe/delivery,
  original precision, GMT/BST transition boundaries, rate limits, history and deployment
  rollback checks. TypeScript and the Vite production build pass.
- Existing lazy MapLibre chunk-size warning and Starlette TestClient deprecation remain.
- No connected browser/apps were available. No FPS, scrolling/zoom performance, real
  marker alignment, touch gestures, visual animation, console/network browser traces,
  audio listening or actual email client rendering claims are made. Pure logic and
  generated audio-buffer tests do not substitute for those checks.
- Required manual widths: 390, 768, 1280 and 1920 pixels. Check all themes, notification
  sections, long station names, keyboard focus, mobile sheet scrolling at all three
  heights, live WebGL zoom/pan/theme swaps, raster fallback and reduced motion.
- The user reported successful production email verification/automatic alerts and
  Google security review clearance on 3 December; these were not re-tested live here.
- No production access, real emails, upstream collection, commit, push or deployment.
  Filename-level Git review found no tracked credentials, databases, logs, private keys
  or local tools. .env contents were not inspected. Google verification and CSP are
  unchanged. All modified/new files are part of the local release.

## Release steps

No new environment variables. Keep production secrets, sender settings and subscription
storage unchanged. Oracle update **is required** for the email format/tzdata changes.
After review and an explicitly authorised Git push, Pages uses the existing frontend
GitHub build integration. On Oracle, from the existing repository checkout:

```bash
git pull --ff-only
sudo python3 scripts/update_oracle.py
curl --fail --silent --show-error https://132.145.21.179/api/status
```

Use the exact rollback command printed by the update script. See ORACLE.md. Do not
recreate the volume or infrastructure. For local Windows use, update the venv once
with `.\.venv\Scripts\python.exe -m pip install -r requirements.txt`, then use start.bat.

---

# FuelScope premium experience update - 2 December 2026

## Completed in this session

- Fixed cross-fuel async result leakage and false cheapest-area notifications. Request
  identity, fuel validation and sequence guards reject late responses; activations and
  reloads establish silent baselines, including aborted/development-replayed effects.
- Added independent manual area/radius/fuel histories, strictly newer snapshot checks,
  a persistent event ledger independent of activity history, shared cross-tab Web Locks,
  saved-price high-water marks and conservative legacy duplicate consolidation.
  Device coordinate histories remain memory-only. Storage/coordination failures fail
  closed for price notifications. No new upstream calls or collector changes.
- Replaced the sound palette with original harmonic layers, pitch movement, filtered
  transients, smooth envelopes, stereo placement and a short restrained echo. Shared
  context, semantic priority, minimum interval and fading replacement limit overlap.
  Added grouped Settings previews, distinct fuel/unsave cues and optional interaction-
  gated welcome signature. Mute and volume preferences survive migration.
- Curated Midnight, true-black AMOLED, Aurora, Emerald, Sunset, Arctic and Classic
  Light palettes, plus System default. Legacy Purple maps to Aurora. Shared tokens
  style surfaces, controls, markers, activity and forms. Amber price digits remain
  independent of the theme, with finite startup and changed-digit transitions.
- Added an original SVG sports saloon and connected fuel pump illustration in About.
  Flow/display/reflection animation pauses offscreen and while the page is hidden;
  reduced motion disables it. No full-screen intro, downloaded artwork or new dependency.
- Added compact activity cards with icons/retailer badges, fuel labels, relative/exact
  times, unread markers, filters and read/view/dismiss actions. Refined panel transitions,
  theme previews, selections, skeletons, recommendation surfaces and button feedback.
- Retailer image failures now fall back to consistent neutral name/initial badges in
  map/list/details/recommendations. Reused the 12 verified local assets; did not invent
  BP, Morrisons or EG artwork. Brand/operator identification rules are unchanged.
- Polished the existing Brevo interface with station/fuel/radius-prefilled shortcuts
  from details, saved rows and Cheapest Nearby; clearer consent, rules, capability,
  verification, unsubscribe and retry states. New escaped HTML email template retains
  the original plain text and signed links. No provider, queue, quota or token changes.

## Verification

- **39 frontend tests passed**, including rapid out-of-order fuel switching, independent
  scopes, identical/older snapshots, reload/effect replay, clearing activity, serialized
  cross-tab replay, unavailable storage, legacy history consolidation, audio scheduling,
  settings migration and all mapped asset files/licence records.
- **46 backend tests passed**, including mocked Brevo delivery, consent/token/rate-limit
  behavior, monthly history coverage, HTML escaping and existing mocked Oracle rollback.
- TypeScript and Vite production build passed. The existing large lazy MapLibre chunk
  warning and Starlette TestClient deprecation warning remain non-blocking.
- No connected browser was available (`apps: [], browsers: []`). Desktop/mobile visual
  rendering, audio listening, real multi-tab browser scheduling, live WebGL/sprite
  rendering, installation and real email inbox delivery are **not verified this session**.
  The cross-tab regression uses serialized shared-store operations, not two real tabs.
- Google Search Console ownership file, production credentials, databases, collector,
  deployment script and hosting configuration were left unchanged. No actual emails,
  upstream requests, production changes, Git commit, push or deployment were made.

## Follow-up and configuration

1. Check the seven palettes, mobile sheet, activity and email dialogs in a real browser;
   listen to Settings > Sound effects previews before enabling audio for regular use.
2. Verify continuous map rendering and sprite behavior in WebGL; this session preserves
   the previous fixed-viewport adapter and OSM fallback, without claiming a new live test.
3. Supply permitted logo assets before replacing neutral BP/Morrisons/EG badges.
4. Email remains off until separately configured. Existing backend-only variables are
   `EMAIL_ENABLED`, `BREVO_API_KEY`, `EMAIL_TOKEN_SECRET`, `EMAIL_FROM`,
   `PUBLIC_FRONTEND_URL`, and `EMAIL_DAILY_LIMIT`; exact CORS origin remains necessary.
   No new environment variables. See [email configuration](ALERTS.md). Provider approval,
   real verification/unsubscribe and bounce/complaint handling remain operational checks.
5. After review and an explicitly authorised push, follow [Oracle update commands](ORACLE.md).
   Existing Pages GitHub integration builds the frontend; Oracle still hosts collection
   and persistent SQLite. The update script prints its exact rollback command.

---

# FuelScope quality update - 1 December 2026

## Current implementation

- Replaced the vector bridge's canvas transform with a fixed viewport that follows
  Leaflet through public APIs. Leaflet still owns markers, UK bounds and inputs.
  Resize is observed, updates use animation frames, and unchanged marker groups no
  longer rebuild on background polling. Missing sprite handling supplies a circle
  or transparent decorative texture. OSM fallback and attribution remain.
- Location errors are inline only; no toast/history duplication. Denial guards remain.
  Locations with reported accuracy worse than two kilometres are rejected with manual
  search guidance. Device coordinates remain session-only unless explicitly included
  in a consented server email rule.
- Permanent amber seven-segment polygons, inactive segments, decimal alignment,
  restrained glow and finite startup/changed-digit animations. Removed colour selector.
- Original layered Web Audio motifs include search, location and price-drop sounds,
  with master enable/mute, level and previews. Added restrained micro-interactions.
- Added verified Co-op Group artwork (12 local assets total); regional co-operative
  brands stay distinct. BP still uses a readable name badge: a suitable permitted
  Helios asset was not established. Operator names do not override official brands.
- Categorised notification activity, filtering, individual dismissal, station links,
  saved price changes, thresholds, current-area improvements, service transitions and
  update notices. Local monthly-low records require the same manually searched area
  and continuous actual observations; switching areas or missing coverage prevents claims.
- Server email subscriptions now support verified targets, station drops, fixed-area
  30-day lows and optional seven/30-day snapshot summaries. Persistent queue, consent,
  deletion links, rate limits, free sending caps and a mocked Brevo integration are
  implemented. Delivery is disabled until backend configuration is supplied.
- Collection status distinguishes publication age, active collection, retries and
  genuine delays, with a 60-second boundary grace. The 300-second cadence, retries,
  rate limiting, single collector and valid cached prices remain unchanged.
- Added backend Dockerfile, restrictive build context, consistent SQLite backup,
  container replacement/health check/rollback script and Oracle instructions.

## Verification and remaining checks

44 backend tests and 31 frontend tests passed; TypeScript and the production build
passed, along with 12 built-page/asset/cached API smoke checks. The backend suite includes mocked provider and Docker rollback tests. A
non-blocking lazy MapLibre chunk-size warning and the existing TestClient deprecation
warning remain. No real email was sent. No commit, push or deployment was performed.

One read-only production `/api/status` request at 19:41 UTC on 1 December showed live
mode, a 300-second interval, an active collection and no stale snapshot. This is one
healthy observation, not proof of uninterrupted collection or a diagnosis of earlier
outages. No government fetch was triggered by development tools.

The supplied screenshots were reviewed. There is no connected browser in this session,
so desktop/mobile appearance, the zoom regression, sound quality, device installation
and live email delivery still require hands-on verification. Email account/sender
approval, credentials, tracking settings and a permitted real delivery test remain
operator configuration tasks; see ALERTS.md. Automated bounce/complaint ingestion is
not implemented. The Oracle script is mock-tested, not executed against production.

Start the next session with these browser/deployment checks rather than a redesign.
Exact commands and rollback instructions are in ORACLE.md. Existing `.env`, production
credentials, databases and infrastructure were not changed.

---
The following is the historical handoff from the preceding pass. Deferred email and
area-record items below are superseded by this quality update.

# Previous development pass - 1 December 2026

## Completed

1. **Startup and browsing:** location-free UK viewport queries from the cached database,
   at most 180 geographical marker groups and 80 listed results; independent saved
   stations, nullable distances, persisted filters, UK bounds/reset and clean search
   focus. Denied geolocation does not disable browsing or automatically re-prompt.
2. **Maps and price board:** key-free OpenFreeMap light/dark vector styles through
   the Leaflet bridge, AMOLED styling and standard OSM fallback. Original seven-segment
   UK board, colour controls and a cached statistics endpoint. Additive nationwide
   observation storage starts with subsequent successful snapshots, without backfill.
   Seven-day claims require recorded coverage with no gap over ten minutes.
3. **Interaction:** optional original semantic sounds, volume/preview, eight appearance
   choices, theme previews, More navigation stack/back/browser history, dialog focus,
   animated toasts, reduced-motion styles and readable 32px/40px retailer presentation.
   The 31-brand registry has 11 verified local assets; remaining brands use names.
4. **Useful details and alerts:** local threshold alert creation, editing, pause/resume,
   deletion, unread count, mark-read/history clearing and clearly labelled local tests.
   Web Locks plus persisted delivery state reduce duplicate polling alerts across tabs.
   Directions on listings and opening hours/fuels in the cheapest recommendation.
5. **Deployment:** reviewed Pages/API configuration, vector worker/CSP, PWA offline
   policy, source credits and export exclusions. Existing Python collector, credentials,
   SQLite data/history, favourites and five-minute scheduling are preserved.

## Verified

- 36 backend tests passed using isolated databases; one existing Starlette/httpx
  TestClient deprecation warning.
- 28 frontend tests passed; TypeScript and Vite production build passed.
- 12 HTTP route/asset checks passed, including browsing, statistics, empty saved
  results, manifest, offline page, icons, new logos and bundled vector worker.
- Build warns about the lazy-loaded MapLibre chunk size. It does not prevent builds.
- Git whitespace check passed; no tracked credentials, SQLite databases, logs or
  local runtime tools were found by the final filename audit.
- No new live government pull, real email, commit, push, deployment or registration.

## Still requiring manual verification

No connected browser was available. Desktop/mobile layout, draggable sheet behaviour,
real WebGL loading/fallback, browser-back interactions, audible sound quality, cross-tab
behaviour and PWA installation have not been visually/device tested this session.
No screenshot or saved HTML attachment was available among accessible attachment files;
the supplied descriptions guided the changes. Remaining account allowance was not exposed.

## Deferred and next steps

- Restart using `start.bat` to load new routes and create the additive observation table.
  No map key is required. Existing live credentials remain backend-only and unchanged.
- Allow real collections to accumulate before expecting a complete seven-day board.
  Existing per-station history is preserved, but cannot establish complete nationwide
  historical coverage retroactively. Missing coverage is explicitly labelled.
- BP and current Morrisons assets remain readable name fallbacks; obsolete or
  unverified artwork was not substituted. Continue asset permission checks as needed.
- Saved-area seven/30-day low alerts need area-consistent observations and coverage
  tracking; nationwide minima cannot establish these. They are not implemented.
- Email delivery remains deferred. Follow `ALERTS.md` for verification, unsubscribe,
  secure token storage, rate limiting, provider configuration and mocked-delivery tests.
  There are no email subscription controls or claims of working delivery.
- Local alerts require FuelScope to remain open. Browsers without Web Locks retain
  per-tab duplicate suppression, but cross-tab delivery cannot be guaranteed exactly once.
- Next session should start with browser/device checks, then these deferred items;
  no architecture rediscovery or full rewrite is needed.
