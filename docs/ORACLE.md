# Oracle backend updates and rollback

The deployed frontend stays on Cloudflare Pages. The backend remains Oracle London,
Ubuntu ARM64, Docker container `fuelscope`, named volume `fuelscope-data`, with the
existing Nginx and Let's Encrypt configuration. No migration or deployment is performed
by development tools. GitHub/Pages automatic deployment settings are unchanged.

## Update after approving and publishing the code

On the Oracle server, from the existing repository checkout:

```bash
cd /path/to/FuelScope-Webscraper
# Only after the intended commit has been approved and pushed:
git pull --ff-only
sudo python3 scripts/update_oracle.py
curl --fail --silent --show-error https://132.145.21.179/api/status
```

Replace the first path with your actual checkout. Do not run `docker compose down -v`,
`docker volume rm`, or remove/recreate `fuelscope-data`. The script does not pull Git,
change Nginx, open firewall ports, alter certificates or print credentials.

It inspects the existing running container and verifies the named volume, simple
bridge networking and one backend TCP port. It builds a dated image using the new
backend-only Dockerfile while the original service stays up. Before stopping anything,
it uses SQLite's online backup API (including committed WAL contents) and integrity
checks to save every top-level SQLite database in `backups/<UTC timestamp>/`. Files
are owner-only; no `.env` values are included. These are consistent per-database
snapshots, not a raw copy of live SQLite/WAL files. Backups contain private alert data.

The script stops the old process with a 60-second grace period, disables its automatic
restart and retains it under `fuelscope-rollback-<timestamp>`. The replacement uses the
same named volume, published addresses/ports, environment, user, working directory,
command, mounts, labels, restart policy, basic CPU/memory limits and logging settings.
A local `.env`, if present, overlays existing environment values. The script explicitly
keeps `FUEL_MODE=live`, `REFRESH_SECONDS=300`, `SYNC_ENABLED=true` and `DATA_DIR` pointing
to the mounted volume. The previous container is stopped before the replacement
starts; the existing collector lock provides additional protection against overlap.

Health checks separately verify API/database access, collector ownership and a fresh
collection after startup. They observe regular collection for up to eleven minutes
without triggering a fetch. A working collector serving retained data is explicitly
reported as DEGRADED if fresh collection cannot be verified; it is not rolled back
solely because the upstream service is unavailable. Application/collector failure
restores the previous container. The script prints the exact rollback command. Database migrations are additive; rollback retains the current data volume,
including prices collected since the update, rather than blindly restoring old data.

Nonstandard networking, devices, privileges, links, unusual mounts or multi-part
entrypoints require a reviewed manual update. The script aborts rather than inventing
those settings. It is tested with mocked Docker calls, **not run against Oracle**.
Check the printed result and production `/api/status` after executing it yourself.

## Rollback

Use the precise metadata file printed by the update, for example:

```bash
sudo python3 scripts/update_oracle.py --rollback backups/20261201T200000Z/deployment.json
curl --fail --silent --show-error https://132.145.21.179/api/status
```

The timestamp is an example, not an existing backup. The command stops the current
container after identity and integrity checks, parks the replacement with restart disabled and renames/restarts the retained
previous one and checks API/collector readiness and regular collection. It does not restore an older database. Database
recovery from a backup is a separate, deliberate maintenance action with all writers
stopped. Do not delete the stopped rollback container until the release is accepted.

## Email and reverse proxy

Email is disabled by default. See `ALERTS.md` for provider, sender, token secret,
privacy, free-tier caps and a separately authorised delivery test. Keep all government
and email credentials backend-only. Existing `VITE_API_BASE_URL=https://132.145.21.179`
continues to work; never put keys in frontend variables.

Preserve existing TLS and proxy configuration. For abuse limits, Nginx should overwrite
`X-Forwarded-For` with `$remote_addr` and pass the scheme. Uvicorn should trust only the
actual Nginx connection IP (`FORWARDED_ALLOW_IPS`), not `*`. Docker bridge addressing
can differ from localhost; confirm the actual proxy connection on your server. Avoid
logging query strings or POST bodies; use `$uri` instead of `$request_uri` in access
logs. Apply a small JSON body limit, such as `client_max_body_size 16k;`, if not already
present. Do not change your working proxy without validating `sudo nginx -t` first.

`backups/`, `.env`, SQLite files, logs, local tools and virtual environments are excluded
from Git/archive exports. `.dockerignore` permits only backend code and requirements
in the image build context. The PWA continues not to cache fuel prices as current data.


## Bounded recovery-point retention

The earlier rule that kept every stopped rollback container indefinitely is replaced.
Retention preserves at least three integrity-checked usable rollback containers,
the newest seven completed archives and every recognized recovery point under
30 days old. Targeted cleanup can remove obsolete stopped rollback containers,
unused owned release tags and eligible archives, never the active container or volume.
Unknown/incomplete/corrupt/mounted archives remain for manual review.

```bash
sudo python3 scripts/update_oracle.py --backup-retention-report
# Review the proposed names before applying:
sudo python3 scripts/update_oracle.py --prune-backups
sudo python3 scripts/server_health.py
```

Cleanup never runs automatically. Applying a reviewed plan requires typing DELETE and refuses deletion when fewer than
three verified rollback points exist. Read the complete retention, privacy, backup
restoration and recovery procedures in [MAINTENANCE.md](MAINTENANCE.md).
These tools were tested locally with mocked Docker, not on the live Oracle server.
This release changes API validation, search, status and collector safeguards, so deploy the backend image
through the normal update process. Merely pulling the cleanup script does not apply
those application changes.
