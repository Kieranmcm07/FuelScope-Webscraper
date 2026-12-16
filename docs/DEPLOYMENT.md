## Current Oracle deployment

### 1.3.0 client release

No Oracle change is required. The production site and PWA use the existing Cloudflare Pages project, project root `frontend`, Node 22+, `npm ci && npm run build`, output `dist`. Include the new tracked audio master and credits in the reviewed source before an approved push. Check that the hashed WAV under `assets/` can be fetched on demand and that the service worker updates normally. Keep the current public API URL and security headers. Never use `dist-android` for Pages.

Android is independent. Follow the [Android handover](ANDROID.md#130-handover). Only the owner can approve signing and publication. Neither channel needs a server restart or a change to CORS.

The live backend is already deployed on Oracle; do not provision a replacement.
See [safe Oracle update and rollback commands](ORACLE.md) and [email configuration](ALERTS.md).
Cloudflare Pages remains the frontend host and its GitHub integration is unchanged.

# Cloudflare Pages and the FuelScope backend

Updated 1 December 2026. Nothing has been deployed or purchased. Pages hosts the
React frontend only. The existing FastAPI service, SQLite files and five-minute
collector need a separate, continuously running backend.

## Pages settings

In Cloudflare **Workers & Pages**, create a **Pages** project using Git integration.
Connect GitHub and select `Kieranmcm07/FuelScope-Webscraper`. Grant access only to
the intended repository. Do this only when you are ready to publish; connecting
the integration and saving a build can trigger deployment.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `frontend` |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` (relative to `frontend`) |
| Node version | `22` (`NODE_VERSION=22`; `.node-version` is also included) |
| Public environment | `VITE_API_BASE_URL=https://api.your-domain.example` |
| Map credentials | None: OpenFreeMap / OpenStreetMap |

The lockfile is committed in the project; Cloudflare installs frontend dependencies
before building. No Python install is needed in the Pages build. Configure production
and preview variables separately, then rebuild when a **public frontend setting**
changes. Normal price updates require no site rebuild.

Do not put `FUEL_FINDER_CLIENT_ID`, `FUEL_FINDER_CLIENT_SECRET`, email secrets or
database paths into Pages/Vite variables. Every `VITE_` variable is public bundled
JavaScript. `VITE_API_BASE_URL` accepts an HTTPS origin (or a base path ending in
`/api`). Blank retains `/api`, preserving local FastAPI serving and Vite's proxy.
Only localhost API URLs may use HTTP. Do not configure localhost in a public build.

The application currently uses one URL and modal views, so Pages' default SPA
fallback is sufficient. `_headers` supplies framing, MIME, referrer and permissions
protections. Its CSP allows HTTPS API connections so a configurable backend works;
tighten `connect-src` to your actual API origin after choosing it. If changing the
map provider, update `img-src` to its permitted tile hosts. Preserve the referrer
header required by OpenStreetMap.

Sources: [Pages build settings](https://developers.cloudflare.com/pages/configuration/build-configuration/),
[GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/).

## Backend requirements

Use an always-on Python host/container or VM with a persistent local volume. A
free sleeping/ephemeral web process cannot satisfy uninterrupted five-minute
collection or preserve SQLite history. Free frontend hosting does not guarantee
free always-on backend hosting; no host account or paid plan has been selected.

1. Install `requirements.txt` with Python 3.11+ and retain production credentials
   in the host's secret/environment store. Do not upload your local `.env` to Git.
2. Set `FUEL_MODE=live`, `REFRESH_SECONDS=300`, `SYNC_ENABLED=true` and
   `DATA_DIR=/persistent/fuelscope`. Restore the existing `live.sqlite3` using a
   consistent SQLite backup, including history. Never overwrite the only copy.
3. Run exactly **one** process/collector for those credentials, for example
   `python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --workers 1 --no-access-log`.
   Keep that port private behind a reverse proxy. Do not use `--reload` in production.
4. Terminate HTTPS at the proxy, restrict accepted hosts, set request/body limits
   and apply sensible per-IP API rate limits. Do not expose SQLite or environment
   files as static assets. Disable location-query access logs or use short,
   privacy-conscious retention. Back up the persistent database and test restores.
5. Set `CORS_ORIGINS=https://your-project.pages.dev,https://your-domain.example` on
   the backend, with exact origins only. Restart the backend after changing it.
   No wildcard Pages domain, wildcard origin or credentialed CORS is allowed.
   Authorise preview origins explicitly if needed. CORS is a browser policy, not
   authentication or protection against bots.
6. Do not cache `/api/*` at a CDN/reverse proxy. Backend responses and browser API
   requests use `no-store`. Monitor collector failures, throttles and disk space.
   API rate limiting and `Retry-After` always take priority over the sync target.

Additional read-only web workers must share the intended data store and use
`SYNC_ENABLED=false`. The local collector lock is not a cross-machine distributed
lock; never run independent collectors on multiple machines with the same credentials.

Local startup remains `start.bat`. Rebuild with `setup.bat` after source changes,
or run `npm run build` inside `frontend`. A backend restart is needed for the new
CORS/response-header/service-worker routes. Existing credential files are untouched.

## Map provider decision

OpenFreeMap is the default vector provider. A fixed MapLibre viewport follows the
Leaflet view through public APIs without double-transforming its canvas. Verified style JSON endpoints on 1 December 2026:
`https://tiles.openfreemap.org/styles/liberty` and
`https://tiles.openfreemap.org/styles/dark`. Both return style specification v8.
AMOLED uses the dark style with original high-contrast vector paint adjustments;
there is no CSS inversion. Settings can follow the website theme or independently
choose light, dark, high contrast, or standard OpenStreetMap raster tiles.

OpenFreeMap explicitly permits public and commercial usage without keys, accounts
or stated request/map-view limits. Keep attribution to OpenFreeMap, OpenMapTiles
and OpenStreetMap visible. Normal HTTP caching is respected; FuelScope does not
prefetch or download offline maps. The service is donation-funded, not an SLA.
If WebGL, a style/resource request, or vector initialisation fails, the map falls
back to standard OpenStreetMap. No CARTO key is read or required anymore.

The vector renderer is lazy-loaded; its worker is bundled and hosted on the same
origin. CSP permits the provider's sprite images and HTTPS tile/font requests;
it does not add `unsafe-eval` or external scripts. A blob image allowance supports
renderer image resources. If you tighten `connect-src`, include
`https://tiles.openfreemap.org` alongside the exact backend origin. The standard
raster fallback remains subject to OSM's tile policy and visible attribution.

Sources: [OpenFreeMap usage](https://openfreemap.org/),
[official Leaflet quick start](https://openfreemap.org/quick_start/),
[MapLibre API](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

## Nationwide browsing and recorded statistics

`/api/browse` reads the cached SQLite snapshot and filters a requested UK viewport.
It returns at most 180 geographical groups and an explicitly labelled list of at
most 80 lowest-priced visible results. Zooming loads more detailed groups; high
zoom co-located sites remain selectable. No visitor browsing request calls Fuel
Finder. Saved IDs can be queried without coordinates; distances are null until
an actual search/device location exists.

`/api/statistics/uk` has a 30-second process cache. Current averages include all
eligible validated stations without brand weighting or additional price cutoffs.
The additive `uk_observations` table records nationwide minima, station identity,
original retailer timestamps, eligible counts and averages during successful
snapshot publication. It retains 35 days. Existing station history is untouched.
No old records are backfilled. A seven-day claim requires observations covering the
window with no gap over ten minutes; otherwise the UI labels the actual partial
period or insufficient history. These nationwide records cannot prove area-specific
lows. Restart the backend to apply the additive table and new routes.

## Installable web app

The manifest includes original FuelScope PNG icons and standalone display mode.
On supported Android browsers, use the browser's **Install app / Add to Home screen**
menu over HTTPS (localhost also works for development). No native application is built.
The service worker caches only an offline explanation page. API data, station views
and map tiles are never cached by it. An open page labels previously loaded prices
when offline; a fresh offline navigation shows no prices at all. Platform-specific
installation and offline behaviour still require device testing.

## Possible future Workers backend

Cloudflare now documents Python Workers and FastAPI support, plus scheduled handlers.
That does **not** make the current process a drop-in Worker. A future migration needs
explicit persistence adapters (for example D1), a scheduled handler with `*/5 * * * *`,
coordination preventing overlapping pulls, persistent throttling state, bounded retry
work and verified atomic publication of complete price snapshots. Preserve original
timestamps, history and licensing throughout. Evaluate request/CPU limits against
real full-feed pulls and test recovery before retiring the Python host.

No migration is implemented. Website rebuilds are never the fuel collection clock.
Sources: [Python Workers](https://developers.cloudflare.com/workers/languages/python/),
[Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).
