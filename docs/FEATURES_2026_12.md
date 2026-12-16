# Audio, local search and comparisons: December 2026

> Historical notes. For the 1.3.0 controls use **More → Settings → Sounds → Advanced · Feedback diagnostics**. The old animation panel has been retired. See [current Android and PWA guidance](ANDROID.md).

## Implemented

- Audio recovery now has an 800ms resume deadline. A hung resume no longer holds
  the playback queue. The next user gesture rebuilds a stalled or closed context,
  disconnecting the old pipeline and clearing context-owned buffers and timing.
  Rejected requests can retry. Sounds more than 300ms old are discarded, including
  stale previews. Background/page lifecycle events discard queued playback; they
  never resume or play audio without interaction. Palette, volume, mute/categories
  and mobile animations are unchanged. Settings > Sounds > Audio diagnostics shows
  local context state, attempts, failures and recoveries. No telemetry.
- Nearby camera framing waits for matching results, includes five nearest stations,
  the cheapest and the origin, and accounts for the existing mobile sheet. The radius
  still determines eligibility. Fit all results shows the entire result set. Manual
  panning and routine price refreshes do not trigger repeated search-camera fitting.
  Local clustering uses exact positions and the actual individual/cluster footprint;
  compact clusters are 76px wide on mobile. Existing national clustering, logos,
  cheapest stars and one-click local cluster choices are preserved.
- Compact collection status distinguishes visitor connection loss, collection in
  progress, delayed collection, failed collection with retained prices and successful
  retrieval. It still opens Data & Sources; no routine-refresh banners were added.
- Filters: retailer, price ceiling, min/max straight-line distance, reported usual
  opening hours, all-week 24-hour schedules, reported amenities and saved-only.
  Preferences stay local without location coordinates. Filters are available from
  results and More; reset and active count are included. They apply only to complete
  nearby/saved data, not partial national samples. List, map, recommendation, local
  average, calculator and comparison use the same filtered set. Alerts and national
  statistics use their existing unfiltered scopes. Unknown hours/distances do not
  satisfy relevant filters. Overnight and UK summer-time schedules are tested.
- More > Compare stations (also in results) compares two or three loaded stations.
  Includes logos, exact prices, distance, fill costs/differences, reported hours,
  available fuels, retailer timestamps, save/directions and expandable travel costs.
  My Garage supplies refill/MPG defaults. Travel uses the existing UK imperial MPG
  calculator, with optional user-entered extra round-trip mileage. Geometric estimates
  are explicitly not driving routes. No paid routing or vehicle data is used.
- UK Fuel Prices retains its amber display and compact averages. View price trends
  opens the existing lazy chart with yesterday/seven-day/30-day comparisons and
  directional colours/icons. The chart samples genuine recorded observations only.

## National-history accuracy and rollout

Existing `uk_observations` stores averages/counts but cannot establish which stations
contributed. Counts can remain equal while station membership changes. A new additive
`uk_coverage` table stores a SHA-256 fingerprint of sorted eligible station IDs for
each fuel/collection. Eligibility remains the existing supplied-price and non-closed
rule. Existing observations and fuel history are never backfilled or rewritten.
The new table follows the existing 35-day observation retention; both tables use their
existing/composite primary-key indexes. Statistics remain cached for 30 seconds and
read the local database only. The collector still runs every five minutes.

A trend requires a fresh endpoint, no observation gaps over ten minutes and identical
verified station membership throughout the period. Missing metadata, changing coverage
or incomplete periods produce an unavailable comparison, not a guessed movement.
This conservative rule may make trends unavailable even after 30 days. Existing
unverified history is still charted with coverage caveats. Yesterday means the same
UK local clock time on the preceding date (23/25 hours across BST changes), rather
than a fabricated calendar-day average. Seven/30-day comparisons use the same rule.
Seven-day recorded-low methodology is unchanged.

The frontend requires `coverage_verified: true` before displaying a movement, so an
older backend cannot accidentally display an unverified change during deployment.

## Deferred and external assets/services

- No motorway filter: the current normalized station model supplies no verified
  motorway classification. No guess from names or brand is made.
- BP Helios remains a neutral badge. [BP's official legal notice](https://www.bp.com/legal-notice)
  was rechecked on 7 December 2026; its download/reuse terms did not establish public
  application redistribution permission. Existing permitted local assets and brand
  aliases remain in place. No unverified remote logo service was added.
- Trip Mode is deferred, not a nonfunctional UI. The [OSRM project policy](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy)
  points to the current [FOSSGIS service](https://routing.openstreetmap.de/about.html).
  Its published summary limits requests to one per second, prohibits heavy use,
  requires attribution/identification, and states route requests enter server logs.
  The full linked terms were inaccessible during review. This session did not establish
  a dependable production arrangement or approve sending precise routes there.
  Openrouteservice's [plans](https://account.heigit.org/info/plans) and
  [terms](https://account.heigit.org/info/tos) were not readable through the available
  tools; current quotas and permissions were not verified. No account/key was created.
  UK self-hosted routing was not benchmarked on the 1 OCPU/6 GB Oracle instance and
  has not been deployed. A future routing integration needs verified provider terms,
  a server-side quota/cache design, privacy notice and failure handling first.
- Additional cosmetic changes to floating search backgrounds were not made without
  a browser rendering check. The working mobile animations are untouched.

## Verification and manual checks

Final results: 117 frontend tests and 57 backend tests passed. The statistics subset
and panel-render checks were rerun after final integration changes and passed.
TypeScript and the production build passed. Existing large JavaScript chunk and
Starlette/httpx deprecation warnings remain; dependencies were not changed.

Automated tests cover original and recovering audio, stale cues, filtered counts and
averages, local preference persistence, overnight/BST hours, retained notification
scopes, UK MPG calculations, comparison markup, map count/geometry preservation,
new station-set metadata, 30-day trends, missing coverage and database compatibility.
No connected browser or physical phone was available. Requested widths 320, 360,
375, 390, 412 and 430px, portrait/landscape, map gestures and speaker playback therefore
remain manual checks; server-rendered markup is not visual verification.

After deployment, test phone sound previews before/after app switching, locking and
unlocking; check Audio diagnostics if sound fails. Search with a collapsed sheet,
inspect nearby logos and clusters, use Fit all results, then verify background polling
does not move the camera. Combine/reset filters; compare two/three stations; check
AMOLED/light layouts and long names. Confirm opening schedules against reported data.

## Deployment

Main changed files: `sounds.ts`, `AudioDiagnostics.tsx`, `SettingsPanel.tsx`, `App.tsx`,
`StationMap.tsx`, `mapClusters.ts`, `collectionLabel.ts`, `stationFilters.ts`,
`StationFilters.tsx`, `StationComparison.tsx`, `CheapestNearby.tsx`, `UKPriceBoard.tsx`,
`UKDashboard.tsx`, `advanced.css`, `backend/database.py`, `backend/statistics.py`,
their regression tests, brand source notes and progress/release documentation.

**Oracle backend update is required for the new national coverage metadata/trends.**
No infrastructure, environment variable, credentials or email configuration changes
are needed. After reviewing, committing and pushing the changes yourself, Cloudflare
uses the existing frontend build workflow. From your existing Oracle repository:

```bash
git pull --ff-only
sudo python3 scripts/update_oracle.py
curl --fail --silent --show-error https://132.145.21.179/api/status
```

The existing update script backs up SQLite consistently, preserves `.env` and
`fuelscope-data`, stops the old collector before starting the replacement and checks
health. Use the deployment manifest path printed by that script for rollback:

```bash
sudo python3 scripts/update_oracle.py --rollback backups/<backup-id>/deployment.json
```

The additive table is created automatically on backend initialization. There is no
manual SQL migration or history reset. Nothing was committed, pushed or deployed
automatically. No paid services or new dependencies were introduced.
