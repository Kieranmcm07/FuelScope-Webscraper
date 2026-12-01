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
