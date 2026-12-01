# Local alerts and future delivery

## Implemented

The Notifications bell now provides **Create Price Alert**, a saved-station selector,
E10/E5/diesel selection, a target price, edit/pause/delete, unread counts, mark-all-read,
clear history and a clearly labelled local test. Creation remains available from a
saved station's details. Rules and delivery state stay in browser storage; no
account or email subscription UI is exposed. Removing a favourite removes its rules.

While FuelScope is open in a visible tab, cached backend prices are checked once per minute, grouped
by fuel type (at most three reads, not upstream Fuel Finder requests). Only valid,
non-stale **live** snapshots can trigger a price alert. The first price below the
threshold and subsequent further falls may notify; unchanged/repeated notified
prices do not. State survives a browser restart. Closed/missing-fuel stations and
demo data cannot trigger alerts. Rules can be removed in Notifications, and activity
can be cleared without resetting the alert deduplication state.

These are in-app alerts, not email, push or guaranteed delivery. Closing or hiding the page
stops checks; changes between observations may be missed. On browsers with Web Locks, only one visible tab evaluates rules at a time. It reads
shared persisted rules and writes delivery state before releasing the lock; storage
events synchronise other tabs. Without Web Locks, single-tab deduplication still
works but simultaneous tabs can duplicate notifications. Device testing is outstanding. Device-level push permission is never requested. Optional chimes follow
the user's sound preference; routine refreshes and map movements stay silent.

## Deferred: saved-area 30-day lows

Do not derive area lows by comparing today's cheapest site with that site's own
history, or imply a full 30-day record from a few samples. Current chart data is a
per-station daily observation, not a complete historical eligible-area snapshot. The
new UK observation table supports only nationwide coverage, not historical areas;
using it for area alerts would be misleading.

1. Add explicit saved-area rules (manual town/postcode, coordinates, radius and fuel),
   separately from transient device location; retain only necessary location data.
2. Record each complete collection's eligibility and prices, including closures,
   missing fuels and collection gaps. Compute area minima for the same geographical
   scope, with original retailer timestamps and observation time kept distinct.
3. Require a complete, defined 30-day observation window. If coverage is incomplete,
   show **Insufficient recorded history** and suppress the historical-low alert.
4. Notify only on a strictly lower observed eligible price than the previous window;
   ties do not create a new record. Use a persistent event ID per rule/fuel/observation
   and test exclusions, gaps, delayed updates, boundaries and notification recovery.

No area-low controls are exposed until this can be computed accurately.

## Deferred: verified opt-in email

Resend is a candidate transactional provider. Its official pricing currently lists
a free tier of 3,000 emails/month with a 100/day cap (checked 30 November 2026).
Confirm provider terms, privacy arrangements and budget before enabling delivery.
No account, API key, domain registration or email send was performed.

Implementation plan:

- Store only verified email, rule parameters, consent timestamp/version and required
  suppression/delivery records. Encrypt storage/backups and restrict database access.
- Use an explicit opt-in flow. Issue cryptographically random, short-lived,
  single-use verification tokens; store token hashes. Return neutral responses to
  prevent address enumeration. Do not activate rules until verification completes.
- Rate-limit subscriptions/verification/resends per address and IP, bound rule counts,
  add CSRF/origin protection for mutations, and use abuse controls where necessary.
- Keep the provider key in backend secrets. Verify a sender domain with SPF/DKIM/DMARC.
  Do not enable open/click tracking or marketing. Render retailer data as escaped text.
- Queue messages with unique deduplication keys, bounded retries and daily/monthly
  send caps. Never enable paid overages automatically. Suppress bounces and complaints
  using authenticated webhook verification and idempotent event handling.
- Include an unguessable unsubscribe link in every message, plus standards-compatible
  one-click unsubscribe headers/POST handling. Suppress immediately without requiring
  login. Provide deletion and short, documented retention for unverified addresses.
- First use mocked delivery tests; after explicit permission, provider test addresses
  can verify accepted, bounced and complaint flows. Actual user emails require a
  separate authorised rollout. Document the controller, processors and privacy contact
  before launch.

Sources: [Resend pricing](https://resend.com/pricing),
[test delivery guidance](https://resend.com/docs/dashboard/emails/send-test-emails).
