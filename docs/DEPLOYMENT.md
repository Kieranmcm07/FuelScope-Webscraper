# Cloudflare Pages and the FuelScope backend

Prepared 30 November 2026. Nothing has been deployed or purchased. Pages hosts the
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
| Optional map environment | `VITE_CARTO_MAPS_KEY` with an owner-issued public map key |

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

Default: unmodified OpenStreetMap streets, with visible attribution and normal
browser tile caching. No colour inversion, tile prefetching or offline map download
is used. OSM's donation-funded tile service has no guaranteed capacity/SLA; review
usage and arrange appropriate hosting if traffic grows.

CARTO was selected as an **optional configured alternative**: its documented raster
styles include Positron (`light_all`) and Dark Matter (`dark_all`). Current official
terms require an issued key and describe free limits of 5 million tile requests/month
for non-commercial use and 1 million for commercial use. Obtain the appropriate
permission/key, restrict it to your domains and monitor limits. No key has been
requested here, and no paid upgrade is enabled. Without a key, native dark-map
options remain disabled and the readable street map works in every website theme.
Attribution includes both CARTO and OpenStreetMap when those styles are selected.

Stadia Maps was also reviewed; its free plan restricts commercial use and requires
production authentication. It is not enabled. These provider terms can change.

Sources: [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/),
[CARTO styles](https://carto.com/basemaps/), [CARTO keys and limits](https://carto.com/basemaps/apikey/),
[CARTO terms](https://www.carto.com/legal/basemap-terms/index.html),
[Stadia pricing](https://stadiamaps.com/pricing).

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
