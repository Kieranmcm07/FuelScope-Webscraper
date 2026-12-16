# FuelScope policy review and release notes

## 1.3.0 audio and privacy update · 16 December 2026

The [sound register](../frontend/src/audio/AUDIO_CREDITS.md) identifies all 13 CC0 clips, creators, pack names, source pages and edits. Retain this record in the source. Recheck the exact source and licence before replacing a clip. No sound library, tracking script or third-party audio host is contacted during playback. The website can request one hashed file from its own origin. Android includes it in the application. Playing a preview does not turn on automatic sounds or upload any diagnostics.

## Original policy review · 29 November 2026

These are implementation and verification notes, not a guarantee of legal compliance.

## Evidence checked

- [Official access guidance](https://www.gov.uk/guidance/access-the-latest-fuel-prices-and-forecourt-data-via-api-or-email).
- [Official developer guidelines](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/dev-guideline): 100 requests per minute per live client, one concurrent request, secure backend authentication and responsible caching/use.
- The official developer portal's publicly served English `termsConditions` text, loaded by its [information recipient registration page](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/get-started-ifr/onelogin). At review time it was in [this portal bundle](https://www.developer.fuel-finder.service.gov.uk/_next/static/chunks/2e4kj9o74t4o4.js). No account sign-in or new agreement was submitted. It confirms OGL plus Aggregator Fair Use conditions, a daily average polling interval no greater than five minutes for public price promotion, objective presentation, original metadata, a discrepancy-reporting route, and exceptions for circumstances beyond reasonable control while taking mitigation/recovery steps.
- [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/): source attribution/licence links, no implied endorsement and relevant exclusions (including personal data and third-party rights).
- [Official discrepancy URL](https://www.fuel-finder.service.gov.uk/motorist/price-report): fetched successfully, leading to government reporting guidance. The UI uses the exact requested official URL without adding undocumented station parameters.
- Current official OpenAPI specifications match the checked-in snapshots. See [API.md](API.md).

The generic developer guide suggests caching prices for 15 minutes; its public-display Fair Use text is more specific and requires a five-minute average polling interval. FuelScope implements the five-minute target. Clarify any conflict in the terms applicable to your particular product directly with Fuel Finder before public release. OGL permits broad reuse, while the developer guide also warns against raw redistribution; this app provides comparisons and no raw dump/export feature.

## Implementation

| Requirement | Behaviour |
| --- | --- |
| Normal polling | Start-to-start 300-second default; elapsed work is deducted. Above-target legacy settings are capped visibly; `.env` is not rewritten. |
| Throttling/outages | Sequential paced requests; bounded transport retries; persistent Retry-After; capped exponential cycle backoff; automatic recovery. |
| One collector | In-process request/sync locks plus an OS lock for the shared local data directory. Reader-only processes use `SYNC_ENABLED=false`. |
| Evidence | Durable sanitized `sync_runs` records in SQLite, plus fixed-field logger events. Inspect actual start intervals and failed cycles; monitor overruns and missed schedules. |
| Fair ranking | Price, distance, then stable station ID as a tie-breaker; no commercial/brand weights. Explicit fuel/area/favourite scope and exclusion counts. |
| Missing or closed | Closed flags exclude a site from available-price comparisons; null/zero prices do not become free fuel. Missing coordinates are counted in a collection warning. |
| Coverage changes | Complete validated changes are accepted with a warning for large drops. Invalid/incomplete fetches preserve the last validated snapshot. |
| Timestamps | Original retailer update/effective strings remain separate from per-batch retrieval time and last complete-sync time. Old timestamps are labelled without removing prices solely because of age. |
| Derived information | Averages and savings are labelled FuelScope calculations; history is last observed daily data, not a current government quote or invented backfill. |
| Reporting | Accessible discrepancy links in station details and Sources on desktop/mobile. Demo stations carry an extra caution against false reports. |
| Attribution | Fuel Finder source, standard OGL attribution, licence link, independence/non-endorsement statement; OSM and Postcodes.io credits retained. |
| Secrets | Existing `.env` preserved; secrets excluded from config repr, frontend/status/logs; credentials sent only to the documented official production host. |
| Location | No guessed city. Explicit search or permission-based device location, accuracy shown, manually selected area remembered, device coordinates session-only. |

## Verification

- 25 backend tests pass: scheduling across a simulated day, throttling/restart recovery, failures/recovery, concurrency, configuration, fair ordering/exclusions, timestamp preservation, credential redaction, existing demo/search/history behaviour.
- Seven frontend tests pass: no default city, saved-area persistence/clearing, device-location privacy/validation, theme preferences, blocked-storage resilience and preservation of displayed price precision.
- Production TypeScript/Vite build passes.
- One controlled read-only upstream verification succeeded: 8,165 stations, 37 sequential requests, 41.449 seconds. A database backup was made first. No price submission/write API was called.
- Browser visual interaction, actual device location permission flows and sustained 24-hour operation remain unverified here; no browser was connected. Offline tests do not substitute for production monitoring.

## Before public or mobile release

1. Keep a continuously running central collector, including when no browser/app is open. A laptop that sleeps cannot meet public freshness expectations. Monitor audit intervals, stale-data flags, failures and collector liveness; alert operators rather than increasing concurrency to catch up.
2. Use one credential-owning collector across all machines. The local lock only works for processes using the same directory on one host. For separate hosts, designate one collector and let web/mobile clients consume its service; do not place SQLite WAL on an unsupported network filesystem or start independent collectors per user.
3. Keep credentials in a backend secret store/environment. Serve over HTTPS, limit public API/geocoding traffic and document retention/privacy. Avoid access logs containing device coordinates or full postcode queries; the local launcher now disables Uvicorn query-bearing access logs.
4. Confirm the current account's Fair Use/OGL terms and any requested application registration updates with the service. Review third-party exclusions, branding restrictions and any proposed redistribution/export use.
5. Resolve the Postcodes.io Northern Ireland commercial-data licence before a commercial release. Select an appropriate map/geocoder service for expected volume and retain its required attribution. The public OSM tile service has limits and no availability guarantee.
6. Verify responsive UI, accessibility, geolocation consent/accuracy and refresh/outage behaviour on real desktop, Android and iOS browsers. Future native apps must use the same central backend, not receive OAuth credentials or poll Fuel Finder themselves.

No native apps or cloud deployment are introduced by this change. No Git commit or push is performed.
