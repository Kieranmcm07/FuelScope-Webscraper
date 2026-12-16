# Driver's Edition checkpoint — 7 December 2026

This release implements Stages One–Four and a targeted Stage Five review. It stops
before the Fuel Market Centre and Journey Planner, as requested when the usage
meter is unavailable. No backend, collector, email, hosting or deployment changes.

## Using the new features

- **More → My Garage:** add up to 20 vehicles, edit details, select calculator
  defaults, record a refuel or open the remaining-range calculator. The card shows
  estimated full-tank range/cost, latest valid recorded MPG and this month's
  assigned fuel spending. A colour and local car icon identify each vehicle.
- **More → My Garage → Fuel spending & savings:** replaces the old tracker panel while retaining
  its records, estimates, comparisons and milestones. Record a completed purchase
  directly; enter any two of litres, pence/litre and total pounds. If all three are
  entered they must agree within one penny. Edit/delete with confirmation.
- Filter by period and vehicle; review spending, volume-weighted price, purchase
  extremes, savings with a recorded baseline, budget and charts. Chart values also
  have an accessible table. Charts do not invent missing purchases or interpolate
  MPG measurements. History initially renders 50 entries, with Show more.
- **Settings → Personal data:** export a versioned JSON file; validate, preview,
  merge or replace a backup. Close other FuelScope tabs before importing. Import
  reloads the app so existing preferences and alert state are read consistently.
- **More → Driving Mode:** a parked-use panel with the cheapest and up to three
  further lowest-price stations in the current filtered nearby search. Large
  Directions buttons open Google Maps. It uses the current vehicle refill quantity,
  separates straight-line distances from routes and shows retained-data warnings.
  It does not request location, calculate a route or fetch stations independently.

## Data and calculations

- `fuelscope-garage-v2` safely reads the original single profile when first needed;
  its stable migrated ID is `legacy-vehicle`. The selected vehicle supplies existing
  Smart Savings and calculator defaults. Removing a vehicle keeps its refuel records
  and recorded vehicle name. No odometer or receipt records are invented.
- `fuelscope-refuels-v2` reads the old v1 savings records until the first successful
  save. Original IDs, prices, comparison baselines and retailer/collection timestamps
  are retained. Old records stay unassigned until edited. Successful validated saves
  retire the legacy copy; failed writes preserve it. An empty v2 log never resurrects
  legacy entries. Old app tabs cannot overwrite v2 records; reload older tabs.
- Receipt totals use integer pence. Without a receipt total, each purchase is rounded
  from litres × pence/litre. Weighted average price is total pence / total litres.
  Uncompared purchases contribute no invented savings. Budgets cover all vehicles.
- Economy uses UK imperial gallons (4.54609 litres), from a full-tank odometer reading
  to the next full tank, including intermediate partial fills. Every intervening fill
  must be recorded. Unknown full-tank mileage, non-increasing odometers, ambiguous
  same-day fills and fuel changes break the interval. Results outside 1–200 MPG are
  omitted rather than claimed as valid measurements. Garage MPG remains an estimate.
- Month-end budget estimates require at least half a month and three distinct recorded
  days, including early and recent coverage. They are explicitly a simple spending-rate
  estimate, not a forecast. Budgets can be disabled with zero; no alerts are generated.
- Duplicate visits for the same vehicle, station and fuel on one day are rejected;
  edit the existing entry. This intentionally cannot represent two same-place fills
  for one vehicle on the same day. Logs support up to 2,000 records.

## Backup and privacy

The 4 MB version-1 backup allowlists garage, refuels, quizzes, budget, favourites,
local threshold alerts, theme/map/sound/animation/haptic/fill preferences and the
basic fuel/radius/sort controls. It does not export device/search locations, diagnostic
logs, notification event ledgers, advanced station filters, credentials, email tokens
or server subscriptions. Existing email subscriptions remain server-side.

Merge preserves current conflicting IDs, preferences and budget, and skips duplicate
visits. Replace requires explicit confirmation. New imported alerts establish a quiet
baseline. Capacity overflow is rejected instead of silently truncating a backup.

A write-ahead snapshot protects multi-key writes; failures restore the previous values.
An interrupted import is recovered before React mounts. If storage remains inaccessible,
the recovery screen prevents further app writes until retry succeeds. The last snapshot
can be restored from Settings. Browser storage is finite and not a permanent backup:
download a file before clearing site data or transferring devices. Supported-data deletion
also removes this snapshot; browser site settings can erase remaining local activity.
Use email unsubscribe links separately.

## Verification and limitations

- Frontend regression suite: 144 passed. Includes migration, storage round trips,
  failed/interrupted imports, duplicate prevention, receipt rounding, imperial range,
  partial-refuel MPG, budget coverage and parked-mode eligibility.
- TypeScript and production Vite build pass. Existing large MapLibre chunk warning
  remains; no new package dependency. Panels stay lazy-loaded and charts reuse Recharts.
- Browser inventory exposes no connected browser. No visual, viewport, touch or
  physical-device testing is claimed. Before release, check 320, 360, 390, 412, 768,
  1024 and 1440px, both light and AMOLED: form wrapping, file input, chart tooltips,
  settings navigation, refuel editing focus and Driving Mode directions.
- Optional photographs and advanced chart interactions are deferred. Current charts
  provide tooltips, view selection and accessible values. No new regional aggregation,
  heatmap or route provider has been implemented or assessed in this checkpoint.
- No production/local personal data was used for automated tests; storage was mocked.
  No real emails, government requests, deployment or commits were performed.

## Next checkpoint

Confirm remaining allowance before Stage Six (Fuel Market Centre) or Stage Seven
(Journey Planner). Inspect existing market/routing documentation then; do not repeat
completed garage, spending or backup work. Current features remain independently usable.

Only the Cloudflare frontend needs rebuilding/deploying after review and your own commit
and sync. Oracle does not need an update. No running costs or external services were added.
