<p align="center">
  <img src="frontend/public/favicon.svg" alt="FuelScope logo" width="96">
</p>

<h1 align="center">FuelScope</h1>
<p align="center"><strong>Find cheaper fuel. Plan smarter journeys.</strong></p>

<p align="center">
  <img alt="UK fuel prices" src="https://img.shields.io/badge/Coverage-United%20Kingdom-2563eb">
  <img alt="Android 1.3.0" src="https://img.shields.io/badge/Android-v1.3.0-3DDC84?logo=android&logoColor=white">
  <img alt="Progressive web app" src="https://img.shields.io/badge/PWA-Available-5A0FC8">
  <img alt="Free and ad-free" src="https://img.shields.io/badge/Free-Ad--free-16803c">
  <img alt="Cloudflare Pages" src="https://img.shields.io/badge/Hosted%20on-Cloudflare%20Pages-F38020?logo=cloudflare&logoColor=white">
</p>

<p align="center">
  <a href="https://fuelscope-webscraper.pages.dev/">Try it online</a> ·
  <a href="#install-fuelscope">Installation</a> ·
  <a href="#what-it-does">Features</a> ·
  <a href="#development">Development</a> ·
  <a href="#data-and-credits">Data &amp; credits</a>
</p>

FuelScope is a free UK fuel price comparison service that helps drivers find cheaper petrol and diesel, work out whether a fill-up is worth the extra journey, and keep track of their fuel spending.

I originally started this as a fuel price map, but it has grown into a set of everyday driving tools. The aim is to keep it useful, straightforward and free, without advertisements, paid placements or a required FuelScope account.

## Try it online

**[Open FuelScope](https://fuelscope-webscraper.pages.dev/)**

No installation is needed. Browse the UK map, search for a town or postcode, or choose **Use my location** to compare nearby stations.

## Install FuelScope

| Platform | Installation |
| --- | --- |
| Android | Signed APK from [GitHub Releases](https://github.com/Kieranmcm07/FuelScope-Webscraper/releases), when available, or install the web app. |
| iPhone / iPad | Open FuelScope in Safari, tap Share and choose Add to Home Screen. |
| Windows / desktop | Use the website, or install it through a supported browser's web-app installation option. |

### Android app

If a verified production APK has been published, download it only from this repository's Releases page. Version 1.3.0 is built for Android 7.0 (API 24) or newer; installation depends on device compatibility and security policy. The 1.3.0 build still requires owner signing, verification and release approval.

- The production application ID is `uk.fuelscope.app`.
- The debug application is separate and is not intended for distribution.
- Update-enabled releases check for signed updates through **More → Help & About → Software updates**.
- Automatic checks can be enabled; downloads and installation require user approval. Android may display security warnings or block installation. Keep Play Protect and other device protections enabled.

**Updating? Do not uninstall FuelScope or clear its storage.** Back up your personal data first and update the existing production installation. If you are migrating from the debug app or web app, export and restore a JSON backup instead.

See [Android installation and release instructions](docs/ANDROID.md) for more information.

## What it does

Version 1.3.0 is the final planned feature release. I’m keeping FuelScope free and focusing on fixes, security updates and small usability improvements. See the [release notes](docs/RELEASE_1.3.0.md) and [maintenance guide](docs/MAINTENANCE.md).

The shorter **More** menu keeps the driving tools together. Open **My Garage** for spending and Personal Insights, **Fuel Market Centre** for price history and comparisons, or **Help & About** for Quick start, the quiz and data sources. Filters stay beside the search results.

### Fuel prices and maps

- Explore an interactive UK-wide map with station clustering and retailer branding.
- Compare E10 petrol, E5 petrol and B7 diesel by price or distance.
- Search by town, postcode or device location, with adjustable search radius.
- Filter by retailer, price, distance, reported opening hours and available amenities.
- Find the cheapest nearby station and compare up to three stations side by side.
- View fuel price heatmaps, national averages, price trends and recorded station history.
- Save favourite stations, share station links and open directions in Google Maps.

### Driving and savings tools

- **My Garage:** save multiple vehicles, tank sizes, fuel types and estimated UK MPG.
- **Smart Savings:** estimate fill-up costs, extra travel costs and potential net savings.
- **Fuel spending & savings:** record refuels, manage budgets and review spending, recorded economy and savings.
- **Journey Planner:** estimate journey fuel requirements, costs, remaining range and possible refuelling stops.
- **Route Intelligence:** import a GPX route and compare nearby stations along its supplied geometry.
- **Driving Mode:** a simplified, parked-use view of nearby fuel options with large directions controls.
- **Personal Insights:** review locally recorded driving and fuel-spending information.

### Personal experience

- Local price alerts and notification history, plus optional email alerts where configured.
- Multiple interface themes, including true-black AMOLED, and independent map appearance options.
- Optional sound effects, volume controls and haptic feedback on supported devices.
- Responsive layouts for phones, tablets and desktop browsers.
- Local JSON backup and restore for supported personal records and preferences.
- Android location accuracy indicators, permission guidance and bounded location refinement.
- Connection-aware refresh behaviour and clearly labelled last-loaded prices when available offline.

## How fuel prices work

FuelScope obtains its fuel and forecourt information from the UK Government's Fuel Finder service. A central backend collects data on a normal five-minute schedule, subject to API limits, failures and retry delays. The website and app use the cached results rather than requesting government data independently.

Prices are displayed in pence per litre. Collection and retailer timestamps are shown where available. Historical charts use recorded observations, not invented historical prices.

Fuel prices, station opening hours and availability can change. Always check the actual forecourt price before refuelling. FuelScope is an independent project and is not affiliated with or endorsed by the UK Government.

## A few things to know

- Station distances are straight-line estimates unless explicitly based on supplied route geometry or entered road mileage. Google Maps handles external navigation; FuelScope does not provide turn-by-turn routing.
- Journey costs, remaining range, MPG and savings are estimates, not guarantees. Allow a sensible fuel reserve.
- Use journey planning and Driving Mode while parked, not while operating a vehicle.
- Live prices, map tiles and external searches require connectivity. Previously loaded matching results may be retained temporarily in memory; this is not a complete offline map or persistent offline fuel database.
- Location permission is optional. Approximate location works with reduced accuracy; manually entering a postcode is another option.
- Personal records are stored locally, not synced between devices. Backups are important because uninstalling the app or clearing storage can erase them. Optional email subscriptions use server-side delivery; location searches and map requests also involve the relevant services.
- Local alerts depend on supported foreground execution; email alerts depend on server configuration. Background push notifications are not implemented.

## Development

FuelScope uses a React and TypeScript frontend, a Python FastAPI backend, SQLite for data storage, Leaflet and MapLibre for mapping, and Capacitor for the Android application.

| Component | Technology |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Uvicorn |
| Database | SQLite |
| Maps | Leaflet, MapLibre GL, OpenFreeMap and OpenStreetMap |
| Mobile | Capacitor, Android SDK, Java 21 |
| Hosting | Cloudflare Pages frontend, Oracle Cloud backend |

<details>
<summary>Run locally on Windows</summary>

Install Python 3.11+ and Node.js 22+. Open Command Prompt in the project root and run:

```bat
setup.bat
start.bat
```

Open **http://127.0.0.1:8000**. Keep the terminal running; press Ctrl+C to stop it.

Without Fuel Finder credentials, the automatic mode uses clearly labelled fictional demo data. Demo prices and stations are not suitable for real journeys. For live mode, obtain your own approved Fuel Finder credentials and follow [API configuration](docs/API.md) and the [official access guidance](https://www.gov.uk/guidance/access-the-latest-fuel-prices-and-forecourt-data-via-api-or-email).

Keep credentials in a local `.env` file and never commit it, databases, private signing keys or personal backups. Use a single collector per credential set.

</details>

<details>
<summary>Build the Android app</summary>

Install JDK 21, Android SDK Platform 36, Build-Tools 35.0.0 and Platform-Tools, in addition to the normal frontend development requirements.

```bat
build-android.bat --check
build-android.bat
```

This produces a local development APK. Production APK signing is a separate owner-controlled process. See [Android documentation](docs/ANDROID.md). Do not distribute unsigned or debug APKs, expose signing credentials or regenerate an existing production key.

</details>

<details>
<summary>Hosting and maintenance</summary>

The frontend is hosted on Cloudflare Pages. Its root directory is `frontend`, the build command is `npm run build`, and the build output directory is `dist`.

The continuously running Python backend and SQLite database are hosted separately on Oracle Cloud. The normal collection interval is 300 seconds, with rate-limit and retry protections. Frontend changes do not inherently require a backend redeployment.

Windows operators can use `maintenance.bat` with their configured trusted SSH alias, and `export-review.bat` for reviewed source exports. Review deployment configuration, backups and changes before touching production.

See [deployment settings](docs/DEPLOYMENT.md), [Oracle operations](docs/ORACLE.md), [maintenance](docs/MAINTENANCE.md) and [security](docs/SECURITY.md).

</details>

## Project layout

| Location | Purpose |
| --- | --- |
| `frontend/src/` | Interface, maps, calculators, driver tools and personal features |
| `frontend/public/` | Website assets and PWA resources |
| `frontend/android/` | Native Android project and update integration |
| `backend/` | API, government data collection, geocoding and SQLite storage |
| `backend/tests/`, `frontend/tests/` | Automated regression tests |
| `scripts/` | Maintenance, build and signing helpers |
| `docs/` | Development history, API, release, security and deployment documentation |

## Tests

From the project root after local setup:

```bat
.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.venv\Scripts\python.exe -m pytest backend/tests -q
cd frontend
npm test
npm run build
```

The 1.3.0 development checkpoint passed 216 frontend tests, 104 backend tests and 22 Android JVM test executions across both variants. Production builds and dependency audits also passed. These checks do not replace real-device testing or establish that there are no security issues.

See [development progress](docs/PROGRESS.md) for detailed results, limitations and remaining checks.

## Found a problem?

Open a [GitHub issue](https://github.com/Kieranmcm07/FuelScope-Webscraper/issues) with your platform, app version, expected behaviour and steps to reproduce the issue. Do not attach private backups, precise personal location, credentials or signing material.

For incorrect retailer fuel data, use the official **Report a Discrepancy** link in FuelScope's station details or Data & Sources section.

## Data and credits

- Fuel data: UK Government Fuel Finder, Department for Energy Security and Net Zero. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). See [Fuel Finder developer guidance](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/dev-guideline) and applicable Aggregator Fair Use terms.
- Maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), with OpenFreeMap and OpenMapTiles attribution as applicable. Normal tile usage policies apply; no bulk offline tile downloads.
- Geocoding: [Postcodes.io licences and attribution](https://postcodes.io/docs/licences/). Review the separate licensing requirements for commercial use of Northern Ireland postcode data.
- Sound effects: [CC0 clips and original creators](frontend/src/audio/AUDIO_CREDITS.md). Try them in **More → Settings → Sounds → Preview sounds**.
- Retailer artwork: [asset credits](frontend/public/assets/brands/credits.json). Brand names and logos belong to their respective owners.
- Route coverage geography: ONS UK ITL1 boundaries, licensed under OGL v3.0. Contains OS data © Crown copyright and database right 2021. See [route documentation](docs/ROUTE_INTELLIGENCE.md).

No separate code licence is asserted here. Third-party data and assets retain their applicable licences. See [compliance notes](docs/COMPLIANCE.md) for further details.

---

<p align="center">Made by <a href="https://github.com/Kieranmcm07">Kieranmcm07</a>.<br>If FuelScope helps you save a little at the pump, a star would be appreciated.</p>
