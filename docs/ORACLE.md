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

Health checks require a responding live-mode API with a previously successful cached
snapshot. They do not demand an immediate government fetch. A failure restores the
previous container automatically. On success the script prints the exact rollback
command. Database migrations are additive; rollback retains the current data volume,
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
container, removes only that container (never the volume), renames/restarts the retained
previous one and checks the cached API. It does not restore an older database. Database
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


## Conservative backup retention

After a healthy update, the script marks that deployment archive as completed and
runs retention. It keeps all recognised successful archives from the past 30 days
and at least the newest seven. It also keeps every archive whose rollback container
or release image is referenced by any existing container, including stopped ones.
No Docker containers, images or volumes are removed by retention.

Legacy backups without the completion marker, failed/incomplete backups, unknown
files, nested directories, symlinks, hard-linked files and mounted data paths are
left alone. Docker inventory must succeed before any cleanup. Only validated archive
files directly under `backups/<timestamp>/` can be removed; there is no recursive
filesystem deletion. A cleanup failure does not undo a healthy deployment.

**Retained rollback containers can keep their backups indefinitely.** This policy
is deliberately not a hard disk-space cap. Existing legacy archives and deliberately
retained rollback containers still need a separate manual review; do not remove them
merely to make the retention count smaller.

After updating the script in your existing Oracle checkout, these commands do not
build, restart or deploy the backend:

```bash
# Read-only count of eligible old archives:
sudo python3 scripts/update_oracle.py --backup-retention-report
# Apply the same conservative policy explicitly:
sudo python3 scripts/update_oracle.py --prune-backups
```

No Oracle image rebuild or application restart is required for this maintenance
change. Future approved deployments use retention automatically. These commands
were tested with mocked Docker calls only, not executed on the live server.
