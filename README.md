# FuelScope

A free UK fuel price comparison service built with FastAPI, SQLite, React, Vite, TypeScript, Tailwind CSS, Leaflet and OpenStreetMap. Map-first search, blue branding, light and dark themes, no advertisements or account required.

## Production maintenance

Windows operators can use `maintenance.bat` with a trusted SSH alias. Use `export-review.bat` for tracked-source reviews. See [operator instructions](docs/MAINTENANCE.md), [security scope](docs/SECURITY.md) and [the mobile architecture note](docs/MOBILE_PREPARATION.md).

See [MAINTENANCE.md](docs/MAINTENANCE.md) for safe source exports, credential checks,
bounded rollback retention, database housekeeping, server health, HTTPS verification
and recovery. The current production email integration is already configured;
example configuration remains a reference for new installations, not instructions
to reset live settings. This release requires an approved Oracle backend update.
No development command deploys, rotates credentials or sends real test emails.

## Current improvements (3 December 2026)

- First visit shows UK-wide geographical clusters from the cached database. Browse without location permission; Saved stations also work without a search area. Real distances appear only after an area/device location is selected. Fuel/radius/sort preferences persist.
- UK map bounds, Reset UK View, viewport queries with bounded marker counts, larger 32px marker logos and 40px list logos. The 31-brand registry has 12 verified local assets; remaining or ambiguous brands use readable name fallbacks.
- Key-free OpenFreeMap light/dark/high-contrast vector styles, with bundled worker, visible attribution and automatic OpenStreetMap raster fallback. No map key or billing account is required.
- Original seven-segment UK fuel board on the initial sidebar and under More > UK Fuel Prices. Current averages and collection-time lows use validated local data; partial history is explicitly labelled. Existing history is never fabricated or backfilled.
- More panels have visible Back controls, browser history and Escape/close support. Seven curated palettes plus System include true-black AMOLED, Graphite, Aurora, British Racing Green, Arctic, Ember and Classic Light. Original layered sounds have grouped previews, mute/volume and an optional interaction-gated welcome signature. About includes a lightweight animated refuelling scene.
- Notification comparisons isolate each fuel and search area, reject late async responses and require a newer snapshot. Switching filters is silent; persistent event deduplication survives clearing activity. Notifications offer create/edit/pause/delete, saved-station and fuel selection, target prices, unread counts, mark-read, clear history and a local test. Web Locks coordinate checks across supported browsers. Alerts work while a visible tab is open.
- Cheapest Nearby, opening hours/fuels, original timestamps and Google Maps driving directions remain available. All estimates exclude uncalculated travel costs.

See [development progress and outstanding work](docs/PROGRESS.md), [deployment settings](docs/DEPLOYMENT.md) and [alert delivery limitations](docs/ALERTS.md). Verified email and recorded-area alerts are implemented with delivery disabled until configured. Push delivery remains deferred. This development update has not been committed, pushed or deployed.

The 3 December release adds a shared visibility/connectivity-aware refresh clock,
individual marker reuse, fractional camera zoom, memoised station rows and lazy secondary
panels. Notifications opens on Activity, with separate local Price alerts and Email alerts.
Location warnings dismiss automatically. Palettes use one token file and a self-hosted
pre-paint initializer; the CSP is unchanged. Email dates now use UK GMT/BST, requiring the
small `tzdata` package in requirements.txt. Existing production email configuration stays
unchanged. Manual visual/audio/WebGL verification is still required before release.

## Start on Windows

1. Install **Python 3.11 or newer** and **Node.js 22 LTS or newer**, with both added to PATH.
2. Double-click **`setup.bat`** once. It creates `.venv`, installs dependencies, builds the frontend, and creates `.env` if missing.
3. Double-click **`start.bat`**. FuelScope opens at **http://127.0.0.1:8000**.
4. Leave its terminal open. Press **Ctrl+C** to stop.

The current workspace has already been installed and built. You can run `start.bat` directly. An ignored portable Node runtime in `.tools` was used for verification; setup also recognises it if Node is not on PATH. Node is needed for building, but not for the normal startup after a build.

No PowerShell activation or execution-policy changes are needed. If port 8000 is already in use, stop the existing server first. Run setup again after frontend changes.

## Demo and live modes

Without credentials, `FUEL_MODE=auto` uses **clearly labelled demo mode**. It has 240 fictional stations in 20 UK cities, with 30 days of simulated history. Start with Manchester; try London, Cardiff, Edinburgh or Belfast. Demo stations, locations and prices are **not suitable for journey planning**. Other towns/postcodes can be searched but may have no nearby demo stations. Sample data is seeded once and keeps its original timestamps across restarts.

For live data:

1. Follow the [official Fuel Finder access guidance](https://www.gov.uk/guidance/access-the-latest-fuel-prices-and-forecourt-data-via-api-or-email), register as an information recipient using GOV.UK One Login, and obtain production client credentials.
2. Copy `.env.example` to `.env` if setup has not already done so.
3. Set these values in `.env`:

   ```dotenv
   FUEL_MODE=live
   FUEL_FINDER_CLIENT_ID=your_client_id
   FUEL_FINDER_CLIENT_SECRET=your_client_secret
   ```

4. Restart FuelScope. The first full UK sync may take several minutes. The small sync indicator opens Data & Sources. The browser checks cached results every minute without triggering upstream requests; normal collection runs silently.

Secrets stay on the Python server. Never put them in frontend files or `VITE_` variables. `.env`, databases and local tools are ignored by Git. An incomplete credential pair causes a configuration error instead of quietly switching to demo. Live authentication or network failures never produce simulated prices.

The integration was implemented against the official authentication and Information Recipient OpenAPI documents retrieved on **24 November 2026**, then checked again on **29 November 2026**. The published specifications were unchanged. A controlled authenticated live collection on 29 November succeeded: **8,165 stations, 37 sequential requests, approximately 41 seconds**. This verifies one production pull, not continuous uptime or guaranteed legal compliance. See [API provenance](docs/API.md) and [release/compliance notes](docs/COMPLIANCE.md).

## Location and appearance

Manchester was previously a fixed starting point, not a detected location. FuelScope now starts with **no assumed location** and an explorable UK map. Search a town/full postcode, or click **Use my location** and answer your browser's permission prompt. Device locations show their reported accuracy; if it is poor, search manually. Device coordinates stay in session state and are sent only to your FuelScope backend for the distance calculation. Geolocation requires HTTPS for public hosting; localhost is supported during development.

Manually chosen search areas are remembered in browser local storage. **Clear area** removes the saved choice. The demo's Manchester area is now an explicit optional choice. The radius is visibly disabled in Saved stations because that view covers all saved locations.

Use **Settings** in the header to choose System default, Clean Light, Midnight Navy, AMOLED Black, Emerald Forest, Arctic Blue, Sunset or Royal Purple. Choices are remembered locally; legacy explicit light/dark choices are retained. Map style is independent of the interface palette.

Desktop uses a scrollable station list beside a full-height map. On mobile, drag the station sheet handle up or down, tap it to expand/collapse, or use its keyboard controls (Arrow Up/Down). Search and filters sit over the map; bottom navigation opens Search, Saved, Calculator and More. **More** contains history and Data & Sources. Select a list row or map marker for details, directions and history. Map buttons fit all results or request your current location. Automatic updates preserve map position and zoom.

Nearby markers cluster without removing stations from the comparison. Select a cluster to zoom in; coincident stations or clusters at high zoom offer a selectable station list. Eleven verified public-domain retailer SVGs are bundled with [asset credits](frontend/public/assets/brands/credits.json). BP, Morrisons, Murco, Applegreen and other unverified assets use readable retailer-name fallbacks. Retailer aliases are shared by listings and markers. OpenFreeMap vector styles work without keys. Standard OpenStreetMap tiles are available as a fallback. Attribution stays visible and normal browser tile caching is respected.

## Five-minute collection

`REFRESH_SECONDS` defaults to **300 seconds**, measured from the **start** of each collection. A 41-second pull leaves about 259 seconds until the next attempt. Positive integer intervals up to 300 are accepted. Larger legacy values are capped at 300 with a visible notice, so an existing `.env` containing `1800` remains untouched and still uses five-minute collection. Invalid/nonpositive values fail validation.

Collection is sequential and paced below the official 100 requests/minute, one-concurrent-request limit. HTTP 429 honours `Retry-After`, including across restarts; network/server failures receive bounded retries and exponential backoff. These exceptional delays take precedence over the normal polling target. Cached results show the last successful collection, next attempt, errors and age warnings. Each price also exposes its separate retailer update/effective times and the time FuelScope retrieved it.

Full prices are fetched each cycle; forecourt metadata is reconciled at least hourly and refreshed early when a new price record references an unknown station. Incremental endpoints were investigated but not enabled because the specification leaves cursor boundaries, late corrections and removal/recovery semantics unresolved. The verified full pull fits within the normal five-minute budget.

## What works

- Interactive map with retailer/price markers, clustering, selection, fit-to-results, current location and search-radius boundary.
- Full UK postcode lookup and town search, with multiple matching places to choose from. Major cities work without a geocoding connection; external place coverage follows Postcodes.io's dataset.
- 1–50 mile radius, E10, E5 and standard B7 diesel filters, price/distance sorting.
- Compact lowest-price and result-average summary; fill-up savings in the secondary calculator.
- Station address, available fuels, usual opening hours, amenities and price timestamps.
- Saved stations in browser local storage. The Saved stations view includes favourites outside the current radius. Only available stations offering the selected fuel are shown.
- Interactive station history chart with 7/30/90-day views. Live history starts when this app first collects data; there is no backfilled government history.
- Fill-up calculator with comparison price, extra round-trip mileage and **UK** mpg. The default comparison is the current result average. Station distances are straight-line distances, not routes.
- Automatic collection while the server runs; retained cached data and visible error/staleness messages on failures. A sanitized SQLite `sync_runs` audit records start/end times, duration, outcome, request/station counts and the next attempt, without secrets or response bodies.
- Official **Report a Discrepancy** links in station details and Sources, plus OGL attribution and an explicit independence statement.
- Loading, empty and error states; desktop, tablet and mobile styles; keyboard-accessible controls.

Prices are in **pence per litre**; totals are in pounds. Comparisons use price/distance alone, with no brand weighting or paid placements. Search averages exclude stations marked closed and missing/zero prices; the UI counts these exclusions. Original retailer timestamps remain visible and older prices remain included without an age-only warning; an unchanged price is not automatically wrong. A legitimate coverage reduction in a complete validated response produces a warning rather than indefinitely freezing the previous market picture. Incomplete/invalid requests retain the previous snapshot. Always check the forecourt price. Displayed timestamps use Europe/London.

## Development and checks

From the project root, start the backend:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --no-access-log
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Use the Vite URL it prints (normally http://127.0.0.1:5173). It proxies `/api` to FastAPI. No credentials or permissive CORS rules are needed in the frontend. Run only **one collector** per set of API credentials. An OS-held lock prevents competing collectors sharing the same local `DATA_DIR`; it is not a distributed lock across machines. Set `SYNC_ENABLED=false` on read-only web processes. Do not use separate data directories or independent machines with the same credentials to bypass this protection.

```powershell
# Root directory
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -m pytest backend/tests -q
# Frontend directory
cd frontend
npm test
npm run build
```

Current checks: **48 backend tests**, **47 frontend tests**, and TypeScript/Vite production build passed (3 December 2026). The 12 HTTP route/asset checks were last run on 1 December and were not repeated in this session. Desktop/mobile visual checks, audible playback, WebGL fallback and device installation remain unverified because no connected browser was available. See [development progress](docs/PROGRESS.md), [Oracle update commands](docs/ORACLE.md) and [optional email setup](docs/ALERTS.md). Tests cover the existing integration/scheduling, CORS, cache headers, logo-size overrides, retailer aliases, fair price ties, estimates, directions, preferences, alert deduplication and the PWA's exclusion of price/map caching. No new upstream live pull was initiated for this UI work.

A browser is not connected to the tooling: desktop/mobile visual verification, touch gestures, audio playback and Android installation remain **untested on a device**. OpenFreeMap style JSON endpoints were verified; actual WebGL rendering and automatic fallback still need browser testing. The user reports production verification and automatic price-alert delivery working as of 3 December; development tests used mocks only; subscription controls appear only when enabled on the live backend. Recorded-area lows require newly accumulated complete observations. Push delivery is not implemented.

For another controlled live check, stop other collectors, then run `.\.venv\Scripts\python.exe -m backend.verify_live`. It respects an already scheduled attempt, uses the collector lock, backs up existing data to `data/live.before-verification.sqlite3`, and prints only outcome/counts/timing. It obtains a token and reads the official APIs; it does not submit or modify government prices. Successful collection updates the local snapshot/history in the ordinary way.

## Layout

```text
backend/
  main.py          HTTP API and frontend serving
  config.py        Environment settings
  provider.py      Official Fuel Finder adapter
  service.py       Background refresh and status
  worker_lock.py   One collector per shared local data directory
  verify_live.py   Controlled verification with a database backup
  database.py      SQLite storage and queries
  geocoding.py     Cached Postcodes.io searches
  demo.py          Explicit fictional dataset
  tests/           Offline functionality tests
frontend/
  src/App.tsx      Dashboard state and views
  src/components/  Map, chart, calculator and sources
  src/styles.css   Responsive dashboard styling
docs/              Official API snapshots and integration notes
data/              Local SQLite files (ignored)
```

`data/demo.sqlite3` and `data/live.sqlite3` are separate. History retains the last observation per station/fuel/UTC day for up to 365 days, keeping repeated unchanged refreshes from filling the disk. Back up these files with FuelScope stopped if you want to preserve collected history. No cloud deployment, authentication or paid integration is included; the server binds only to loopback.

## Data and licensing

- Fuel data: UK Government Fuel Finder, Department for Energy Security and Net Zero. **Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).** Follow the Aggregator Fair Use Policy accepted at registration and the [developer guidelines](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/dev-guideline). FuelScope is not affiliated with or endorsed by the UK Government. The guideline's generic 15-minute cache suggestion conflicts with the public-display policy's five-minute target; this app follows the more specific public-display requirement. The guidelines also caution against raw redistribution, so no raw export feature is included. Resolve any redistribution/product-specific uncertainty with the service before a public release.
- Maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) requires visible attribution and prohibits bulk/offline tile downloads. Browser caching is retained; no tile scraping or prefetching is implemented. `MAP_TILE_URL` can be changed in `.env`; update attribution too if your replacement provider requires it.
- Geocoding: [Postcodes.io licences](https://postcodes.io/docs/licences/). Contains Ordnance Survey data © Crown copyright and database right 2025; Royal Mail data © Royal Mail copyright and database right 2025; National Statistics data © Crown copyright and database right 2025; NRS data © Crown copyright and database right 2025. **Commercial use of Northern Ireland postcode data requires a separate NI Land & Property Services licence.**
- Searches are submitted only on request, cached locally for 30 days, and spaced at least one second apart. Search queries and map views are shared with their respective providers. Favourites stay in your browser. Internet access is required for map tiles, external geocoding and live prices; included demo city searches, prices and history work offline.

Before any public or Android/iOS release, use a continuously running central backend, HTTPS, an appropriate map/geocoding usage plan and a privacy notice; review the Northern Ireland commercial geocoding licence and current Fuel Finder terms. See [the release checklist](docs/COMPLIANCE.md). No deployment, account changes, native app development, commits or pushes are performed by this update.
