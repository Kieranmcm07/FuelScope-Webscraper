# FuelScope alerts and email delivery

## Local notification centre

Notifications now include target-price events, saved station price changes, cheaper
prices in the current search area, meaningful collection delay/recovery, and application
version changes. Categories, unread filtering, individual dismissal, station links,
mark-all-read and rule editing are available. Location errors stay inline only.

Local monitoring reads the cached API every 60 seconds while a tab is visible. Web
Locks coordinate saved-station polls across tabs; browsers without this API have
weaker cross-tab guarantees. Unchanged prices do not re-notify. Foreground area lows
record actual published snapshots for the same manually searched location, radius
and fuel; changing the scope resets the record. A 30-day claim requires continuous
recorded coverage with no gap over ten minutes and a strictly lower price. Device
coordinates remain session-only and are not used for persistent local area history.
No claim is made when history is incomplete. Clearing site data clears local rules.

## Server email implementation

`backend/email_alerts.py` adds persistent opt-in rules, observations, a bounded outbox
and rate limits to the existing database. No separate Fuel Finder pulls are made.
The delivery adapter uses Brevo's documented transactional endpoint and can be
replaced through the injected `send(email, subject, body, event_id)` interface.

Implemented choices:

- Target price at a chosen saved station or within a fixed search area.
- Price drops at a chosen station.
- New recorded 30-day area lows after sufficient observations of the same area.
- Optional current-snapshot summaries every seven or 30 days. These are explicitly
  snapshots, not fabricated historical averages or calendar-month reports.

Notifications > Email alerts exposes subscription controls only when the server
advertises enabled live delivery. Existing local rules are separate. Removing a
local favourite does not unsubscribe its email rule; use the email's deletion link.

Explicit consent is stored with a version and timestamp. Signed, purpose-bound
verification links expire after 24 hours; no raw bearer tokens are stored in SQLite.
Verification is idempotent and does not create another rule. Links use URL fragments,
which are removed from browser history and sent in JSON POST bodies only after the
user confirms; mail scanners following a URL alone cannot subscribe or unsubscribe.
Unsubscribe deletes that rule, address, observations and queued messages. An already
in-flight provider request cannot be recalled. Retain the signing secret when pausing
sends so unsubscribe links continue to work. There are no compulsory accounts.

Limits: 200 total rules, five per email, four requests per email/day, eight per IP/hour,
100 subscription requests/day globally and a default 90 delivery attempts per rolling
24 hours. Exact-origin JSON CORS is limited to email POST routes. IP/address limiter
keys are HMAC hashes and expire after two days. Configure Nginx and Uvicorn to trust
only the actual reverse proxy so client-IP limits work, never arbitrary forwarded IPs.

The sender holds a separate OS lock in the existing volume. It only observes fresh,
published live snapshots. Queue event IDs suppress repeated events across restarts.
Delivery is marked accepted only when the provider returns a message ID; this is not
proof of inbox delivery. HTTP 429 is deferred for one hour and consumes an attempt.
Timeouts, crashes during sends and ambiguous provider errors remain `uncertain`, not
blindly resent. This favours avoiding duplicates over guaranteed delivery. Old price
messages expire after eleven minutes instead of sending stale prices as current.
Expired verification requests are cleaned up after 48 hours. Observations/outbox
records have a 35-day retention limit. Verified rules remain until unsubscribed.

## Configuration still required

No provider account was registered and no real email was sent in development.

1. Choose an existing or separately authorised Brevo Free account, verify a sender,
   and enable transactional delivery in that account. Do not enable paid overages.
   The documented free allowance is 300 emails/day; other applications on the same
   account share it. FuelScope defaults to a lower cap and cannot reserve account quota.
2. Set the following **backend-only** values in Oracle's existing `.env`:

   ```dotenv
   EMAIL_ENABLED=true
   BREVO_API_KEY=<your private transactional API key>
   EMAIL_TOKEN_SECRET=<random secret of at least 32 characters>
   EMAIL_FROM=<verified sender address>
   PUBLIC_FRONTEND_URL=https://fuelscope-webscraper.pages.dev
   EMAIL_DAILY_LIMIT=90
   CORS_ORIGINS=https://fuelscope-webscraper.pages.dev
   ```

   Generate the signing secret locally with
   `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`.
   Never put these values in Vite, Git, screenshots or a public issue. Keep `.env`
   readable only by its owner. Back it up separately from distributable code.
3. Brevo may replace an unauthed/free-mail sender with its compliant sending address.
   No domain purchase is required by this implementation, but sender acceptance and
   deliverability depend on Brevo. If it rejects your chosen sender, leave delivery
   disabled until you have an accepted sender; do not purchase anything automatically.
4. Recipient payloads request `removeTrackingPixel: true` and no pixel consent.
   Messages contain escaped plain text and no tracking links/images. Disable any
   account-level click tracking and inspect a permitted test message before launch.
   FuelScope does not register marketing contacts. Provider delivery/bounce metadata
   still exists in Brevo; review provider retention and privacy settings.
5. Restart through the documented Oracle update process. Keep one collector process,
   persistent `fuelscope-data`, existing TLS and exact CORS origin. Limit JSON request
   bodies in Nginx (for example 16 KB). Do not log POST bodies or verification tokens.
6. Perform a separately authorised real verification/unsubscribe test. Mock tests
   already cover provider acceptance/failure, token expiry, opt-in, rate limits,
   deduplication, retained history gaps and rollback. Inbox delivery, provider account
   approval, bounce suppression and actual unsubscribe links remain untested live.

An inbound bounce/complaint webhook is not implemented. Brevo's suppression mechanisms
must remain enabled; rejected sends are not retried. Monitor grouped outbox states
without displaying recipients. No billing automation exists. If you disable email,
keep `EMAIL_TOKEN_SECRET` and `PUBLIC_FRONTEND_URL` unchanged for deletion links.
Database backups contain email data: restrict/encrypt backups, retain only as long as
needed (suggested maximum 30 days), and explain that deletion ages out of backups.

Official sources checked 1 December 2026:
[transactional API](https://developers.brevo.com/reference/send-transac-email),
[pixel removal field](https://developers.brevo.com/docs/send-a-transactional-email),
[free plan](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans),
[sender verification](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email),
[free sender rewriting](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).
