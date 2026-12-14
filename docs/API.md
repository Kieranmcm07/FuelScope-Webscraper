# Verified Fuel Finder integration

Official documents retrieved on 24 November 2026 and reverified on 29 November 2026. The local access-token reference now uses placeholders for credential-like examples. It is not a byte-for-byte copy of the upstream document.

- [GOV.UK access guidance](https://www.gov.uk/guidance/access-the-latest-fuel-prices-and-forecourt-data-via-api-or-email)
- [Public API overview](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/public-api)
- [Authentication](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/api-authentication)
- [Developer guidelines](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/dev-guideline)
- [API fields guide](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/api-guide)
- [Information Recipient OpenAPI](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/api/openapi/info-recipent.en.json)
- [Access Token OpenAPI](https://www.developer.fuel-finder.service.gov.uk/fuel-finder/api/openapi/access-token.en.json)

The two `.openapi.json` files here are unmodified official documentation snapshots, not captured account responses. Any credentials shown in their examples are the public documentation's example values, not working FuelScope credentials.

## Implemented contract

Production base: `https://www.fuel-finder.service.gov.uk`

| Purpose | Request | Response used |
| --- | --- | --- |
| Access token | `POST /api/v1/oauth/generate_access_token`, JSON `client_id`, `client_secret` | `data.access_token`, `data.expires_in` |
| Station information | `GET /api/v1/pfs?batch-number=N` with Bearer token | Stations keyed by `node_id`; `location`, `brand_name`, `trading_name`, closures, amenities, opening times |
| Prices | `GET /api/v1/pfs/fuel-prices?batch-number=N` with Bearer token | `node_id`, `fuel_prices[]`, `fuel_type`, `price`, `price_last_updated` |

The generic authentication guide includes illustrative form-encoded OAuth instructions. The **endpoint-specific OpenAPI** instead specifies JSON containing client ID and secret; this adapter follows that specific contract. It does not guess a scope or append an invented OAuth path.

The data schema specifies an object with a `data` array, while its examples show a bare array. Both documented forms are accepted. Unsupported envelopes fail closed. `B7_Standard` in the field guide and `B7_STANDARD` in the OpenAPI examples are normalised to `B7_STANDARD`. Prices are pence per litre; no multiplication by 100 is applied. Zero/null prices are omitted. Invalid values or required fields fail validation and retain the previous snapshot. Original retailer update/effective timestamp strings are preserved verbatim; a separate `retrieved_at` records when the price's response batch reached FuelScope. Closure flags, closure date and metadata retrieval time are retained separately.

Full-fetch pagination continues through short pages until the documented HTTP **404** end marker. It never assumes a short page is the last batch. Unexpected empty successful batches, repeated batches, exhausted safeguards or network errors do not replace the existing snapshot. A greater-than-30% drop in stations with prices in a complete validated fetch now produces a visible coverage warning while accepting the new snapshot; this avoids indefinitely hiding legitimate changes to fuel availability or station closures. API pagination itself does not provide a snapshot-consistency guarantee.

The documented incremental routes are `/api/v1/pfs/fuel-prices` and `/api/v1/pfs` with `effective-start-timestamp` and `batch-number`. Their path descriptions show a UTC date-time, but the parameter schema/example says date-only. The price endpoint terminates with HTTP 200 when exhausted, whereas full fetches use 404. Inclusion boundaries, late corrections, cursor expiry and deletion/unavailability recovery are not defined. **Incremental collection is therefore not enabled.** Full prices are reconciled every cycle, with hourly station metadata and early metadata reconciliation for newly referenced station IDs. A verified full pull took about 41 seconds, well inside the five-minute period.

## Refresh and rate limits

- Official limit: 100 requests/minute/client; **one concurrent request**.
- This implementation: a single background sync worker, at least 1.05 seconds between requests including token calls, with no manual upstream refresh endpoint.
- Prices default to a 300-second start-to-start schedule. Synchronisation duration is subtracted from the wait; no overlapping catch-up pulls occur on overrun. Positive integer settings up to 300 are accepted. Longer legacy values are capped with a notice without rewriting `.env`. Station metadata is cached for one hour. The browser reloads local results/status every minute when visible.
- Access tokens remain in memory and renew before expiry; a 401 allows one fresh-token retry. 403/authentication errors fail visibly.
- Network errors and 5xx responses get two bounded exponential retries. Failed cycles back off for 60, 120, 240, 480, then at most 900 seconds. 429 responses pause collection for at least `Retry-After` (seconds or HTTP date), with a 60-second lower bound or five minutes if absent/invalid. The scheduled retry persists in SQLite across restarts. Successful recovery resets backoff. Throttles always take precedence over the five-minute target. No response bodies or credentials are logged or sent to the UI.
- Successful snapshots and observed history are written in a single SQLite transaction. History retains the last observation per UTC day for up to 365 days. Failed collection leaves both intact. Real price changes are not reconstructed for dates before collection began.
- A restart respects the previous schedule and any outstanding retry delay. An OS-held collector lock prevents duplicate workers sharing the same local data directory and is automatically released on process death. It is not a multi-host lock; public deployments must designate one central collector. `SYNC_ENABLED=false` disables collection on reader processes.
- SQLite `sync_runs` stores start/end timestamps, outcomes, duration, request count, station count and next attempt. These are operational audit records, not price data. They can support measurement of actual daily intervals and outages; a configured interval alone is not proof of uptime/compliance. No secret/client/token values, upstream bodies or exception dumps are stored.

## Geocoding and map documentation

Town search uses [`GET /places?q=...`](https://postcodes.io/docs/api/place-query/); full postcodes use [`GET /postcodes/:postcode`](https://postcodes.io/docs/api/lookup-postcode/). Only coordinates and display names are retained in the local cache. It is an explicit submit search, not keystroke autocomplete. Queries are parameterised and bounded; database values use SQL parameters.

OpenStreetMap uses the [documented HTTPS tile URL](https://operations.osmfoundation.org/policies/tiles/) with browser caching, visible attribution and no prefetch features. FuelScope does not use the public Nominatim service.

## Verification boundary

On 29 November 2026, the configured production credentials successfully authenticated and completed a full pull: **8,165 stations, 37 requests, 41.449 seconds**, with one request at a time. The existing SQLite database was backed up first. Offline tests cover failed/throttled requests and recovery without deliberately provoking production throttling. This verifies one successful pull, not sustained 24-hour polling or guaranteed compliance. Full policy/licensing provenance and outstanding public-release concerns are in [COMPLIANCE.md](COMPLIANCE.md).

## FuelScope client boundary

Only the server communicates with the government feed. Web and future mobile clients should use the public FuelScope API. Use the generated FastAPI schema from a local demo instance to check field names and bounds before each release.

- GET /api/status describes collector state, last successful snapshot, stale flag and next scheduled check. HTTP success alone does not establish price freshness.
- GET /api/search uses a UK place or postcode. GET /api/stations uses a centre and radius or saved IDs. Keep distance and price sorts distinct. GET /api/browse serves viewport stations or clusters. GET /api/stations/{station_id}/history returns available observations.
- GET /api/statistics/uk accepts the compact board or market view. GET /api/heatmap and /api/heatmap/stations serve cells and matching paginated station rows. Reopen a changed snapshot on 409.
- GET /api/journey/stations provides a fuel-specific index. Match imported tracks on-device. No automatic routing provider is enabled.
- Only email operations accept JSON POST. Subscribe, verify and unsubscribe bodies are capped at 8 KiB. Treat 413 as oversized and 422 as invalid fields. Keep tokens out of URLs sent to the API, diagnostics and analytics. Honour throttling and preserve stale labels during outages.
