# Personal features

All features below run in the frontend. No new environment variables, accounts,
vehicle APIs, routes service, backend migrations or Oracle restart are required.
The normal Cloudflare Pages frontend build is sufficient when you choose to release.

## Where to find them

- **Calculator > Smart Savings**: select an alternative and a station to visit.
  Quick estimate still offers the original manual-price calculator.
- **More > My Garage**: save, edit or delete a single vehicle. MPG and usual refill
  prefill both calculator modes. Fuel is applied to the search only through the
  explicit Use vehicle fuel button. Tank capacity validates the usual refill.
- **More > Savings Tracker**: view, correct and delete confirmed refuels. Start a
  comparison from this page, then choose Record completed refuel in Smart Savings.
  You must confirm you actually refuelled; Directions never creates a record.
- **More > Fuel Price Quiz**: one guess per fuel per UK calendar day. Start freezes
  the national average and collection timestamp. Reloads retain unfinished quizzes.
- **Settings > Touch**: enable optional short haptic feedback on supported browsers.
  It starts disabled and does not change sound preferences or device volume.
- **About**: tap the car or focus it and press Enter to illuminate its headlights.

## Smart Savings assumptions

Prices remain the supplied pence-per-litre values. Let `L` be litres bought, `M` UK
imperial MPG, `P` the chosen station price, `R` the alternative price and `D` total
additional miles relative to visiting that alternative:

```
litres per mile       = 4.54609 / M
gross pump saving     = L * (R - P) / 100
additional fuel       = D * 4.54609 / M
additional fuel cost  = additional fuel * R / 100
net estimated saving  = gross pump saving - additional fuel cost
break-even miles      = gross pump saving / (litres per mile * R / 100)
break-even refill     = additional fuel cost / ((R - P) / 100)
```

Break-even figures are unavailable when there is no positive pump-price advantage.
They refer to **total additional miles**, not one-way distance to the station.
The alternative's price values consumed fuel. Time, wear and non-fuel costs are
excluded. Estimates are not guarantees.

Without actual mileage, a dedicated trip uses twice the positive difference in
straight-line station distances. This is a rough proxy, not measured road mileage;
it may substantially understate driving costs. A shorter straight-line trip is not
credited with unmeasured travel savings. Existing-journey detours require an entered
additional distance. Entering 0 explicitly means no additional travel.

Best Value orders comparison candidates by this net estimate with the same MPG,
refill and straight-line assumptions. It is disabled with entered road mileage or
missing distances because one candidate's detour cannot describe every candidate.
It compares the current loaded eligible stations only; limited viewport results are
labelled. The main map's Price and Distance sorts and official prices are unchanged.

## Local records and limits

Storage keys are versioned `fuelscope-vehicle-v1`, `fuelscope-refuels-v1` and
`fuelscope-quizzes-v1`. Haptics use the existing settings record. Nothing is sent to
an external service; no precise device coordinates are stored by these features.
Vehicle profiles and refuels can be deleted individually. Clearing this site's
browser data also clears these features, including quiz results. There is no cloud
backup or cross-device sync. Storage errors are shown rather than claiming success.

Refuels include the named alternative, captured price timestamps, actual paid price
and litres, and estimated additional travel fuel cost. Editing a visit date does not
reconstruct historical prices. Demo or stale snapshots cannot create refuel records.
One entry per station/fuel/date prevents repeated recording; correct the existing
entry for that date. The local log supports up to 2,000 entries. Negative estimates
are retained in totals. Milestones are derived from the current net total, so deleting
or correcting a record can change eligibility. No viewing event or notification
counts as a completed refuel.

The quiz reads FuelScope's existing cached statistics endpoint only when Start is
pressed, never the government service. It requires a successful live collection no
older than 15 minutes. The answer uses the board's derived average rounded to 0.1p/l;
official station prices are not rounded or changed. First start and first submitted
guess win when merging stored attempts. These are casual local statistics, not an
anti-cheat system or public leaderboard.

## Verification

75 frontend tests passed, including 10 new tests for imperial conversions, round
trips/detours, invalid inputs, break-even maths, duplicate records, milestones,
frozen quiz answers, UK calendar days, storage and opt-in haptics. TypeScript and
Vite production build passed. Existing map, notification, refresh, sound, theme
and mobile geometry regression tests also passed.

No browser was connected to the automation environment. Rendered layouts, touch
interaction and physical vibration still require a manual check at 320, 360, 390,
412px and desktop widths, including landscape and reduced motion. No real email
was sent. Existing vector-map chunk-size warning remains unrelated to these changes.
