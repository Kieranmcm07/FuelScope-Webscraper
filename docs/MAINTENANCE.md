# FuelScope maintenance

## Maintaining 1.3.0 and later

FuelScope is in maintenance mode. Prioritise broken functionality, security patches and small fixes that make the existing service easier to use.

- **Occasionally and after an incident** run `maintenance.bat` option 2. Check API and database availability, last successful collection, collector, storage and certificate. A retained snapshot can outlive an upstream failure. Recheck after the next normal collection before declaring recovery. Use option 6 for diagnostics and the recovery instructions below for a stopped container.
- **Weekly** check HTTPS expiry and renewal evidence, backup age, size and free space (option 7). Preview retention with option 8. Preserve an independent recovery copy. Only restore a database after confirming damage and reviewing the procedure below. Leave Certbot's six-hour schedule and reload hook in place.
- **Monthly and before a release** review npm, Python and Gradle advisories against shipped versions. Apply compatible fixes individually and rerun the [tests](../README.md#tests), Android unit tests and lint. Review Fuel Finder terms, attribution, discrepancies, map and geocoding conditions when suppliers change. Check [licences](COMPLIANCE.md) and credit any replacement asset before distribution.
- **For bug reports** request build, platform, short reproduction and a redacted screenshot. Reproduce with disposable records. Route incorrect pump prices to Report a Discrepancy. Handle security concerns privately. Never request passwords, entire project folders, personal backups or precise travel data.
- **For an Android fix** back up records, increment both version fields, reserve a new code and follow the [owner signing and verification steps](ANDROID.md#preparing-an-update-enabled-release). Keep the existing key offline. Verify the three files before approving a stable GitHub release. Check policy and device limits first. Test an in-place update and keep the PWA available. Browser, debug and release storage are separate.
- **For website fixes** deploy only the [Pages build](DEPLOYMENT.md) after review. No Oracle update is needed for client-only changes. Confirm offline recovery, local records and attribution after an update. Retain the previous good website deployment for rollback.

## Windows operator menu

Use `maintenance.bat` from the reviewed checkout with Python 3, Windows OpenSSH, a trusted host already in known_hosts and an existing SSH configuration. Supply your SSH alias (or user@host) and the existing checkout directory on Oracle. The directory can be absolute or relative to the remote home directory, without spaces. Optionally set `FUELSCOPE_SSH_HOST` and `FUELSCOPE_SSH_DIR` locally. Keep keys outside the project. Verify the server fingerprint independently before first use. The menu never provisions a server or pushes code.

- 2 checks health. 6 also lists releases. 7 lists disk, timestamped backups, rollback containers and unreferenced release tags. 8 previews cleanup with integrity checks, which can take time. None changes releases.
- 3 runs a fast-forward pull on Oracle. First review what is on the remote branch. Use this before running newly released scripts. If Git reports failure, inspect the checkout privately. Never force a reset. Do not sync during a deployment.
- 5 starts only the existing exited service by container ID. 1 builds and switches with a short startup check. 4 also observes normal collection. 9 is optional cleanup. Each change requires YES. Cleanup additionally requires DELETE on Oracle. Confirm only after checking inventory, preview, free space and an independent backup.
- Use the same checkout for all operations. The updater uses a Linux lock and checks running FuelScope names and volume use. Other operators must not issue manual Docker commands concurrently.

### Stopped service and interrupted switches

The December incident established a clean exit code, a retained 8,171-station snapshot and a later empty upstream page. It did not establish why the process stopped or whether the incidents were related. Check health and the restart policy first. Preserve timestamps and locally review relevant service events before any restart. Do not share logs or full Docker inspect dumps.

```bash
sudo python3 scripts/update_oracle.py --inventory
sudo python3 scripts/update_oracle.py --recover
sudo python3 scripts/server_health.py
```

Only run recovery with approval and an **exited** canonical container. It checks live mode, the writable named volume, data path, Docker mountpoint, SQLite header, competing processes visible through Docker and one TCP port. It starts the existing ID and checks database, collector and snapshot readiness. A quick check can report retained data. Check again after the scheduled collection. A host without the expected local Docker volume layout or explicit live configuration needs review. Never create an empty replacement volume. A build failure leaves the running backend alone. After a failed switch check health even if automatic restart succeeded. If the canonical name is missing, use the exact matching manifest procedure below after review. If the process stopped between operations and restart policy is disabled, investigate before any further deployment.



This release keeps Cloudflare Pages, the existing Oracle VM, `fuelscope`,
`fuelscope-data`, Nginx, HTTPS and Brevo. It adds no services or dependencies.
The Oracle application runs independently of your PC. Availability still depends
on Oracle, networking, certificates, free-tier limits and the upstream providers.
Do not generate artificial load to avoid idle-instance reclamation.

## Check the server

Run from the existing Oracle repository directory, not your Windows checkout:

```bash
sudo python3 scripts/server_health.py
curl --fail --silent --show-error https://132.145.21.179/api/status
sudo docker ps -a --filter name=fuelscope --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}'
```

The read-only health command makes one request to your cached backend, reads
aggregate database counts and checks the public TLS certificate. It never requests
Fuel Finder data, sends email or prints credentials, recipients or tokens. Exit 0
means the checks passed; exit 2 means review is required (including low disk space,
certificate expiry within 24 hours or evidence of renewal failure, stale data or a missing automatic restart policy).
`--https-url https://your-existing-host` selects a different existing public host.
Do not add `curl -k` or otherwise bypass certificate validation.

- `last_success` is FuelScope's successful collection time, not a retailer update.
- `snapshot_age_seconds`, `collection_state`, `recent_failures` and `next_refresh`
  distinguish retained/delayed data, collection in progress and scheduled retries.
- `collector_active` identifies the process holding the shared collector lock.
- `database_available` and `station_count` report database/snapshot availability.
- `email_queue_counts` are grouped states only. `accepted` means provider acceptance,
  not guaranteed delivery; `uncertain` requires review, not automatic replay.

**Occasionally/daily:** check the report, especially after deployments or outages.
**Weekly:** review disk growth, backup retention report, TLS renewal timer and grouped
email failures. Keep an encrypted off-server copy of a recent verified database
backup and the existing secrets, separately from distributable source archives.
**Monthly:** test restoring a backup into an isolated, non-networked environment;
review OS security updates and provider account notices. Check Docker log rotation:

```bash
sudo docker inspect --format 'driver={{.HostConfig.LogConfig.Type}} max-size={{index .HostConfig.LogConfig.Config "max-size"}} max-file={{index .HostConfig.LogConfig.Config "max-file"}}' fuelscope
df -h
sudo docker system df
```

Never run indiscriminate Docker prune commands. Existing Docker logging settings
are preserved, not silently changed. If unbounded `json-file` logging is in use,
configure a reviewed size/count limit for this container at a maintenance window.
Check the Docker storage filesystem too if it is separate from the checkout.

## Deploy and verify

After reviewing, committing and pushing the intended release yourself:

```bash
git pull --ff-only
sudo python3 scripts/update_oracle.py
sudo python3 scripts/server_health.py
curl --fail --silent --show-error https://132.145.21.179/api/status
sudo python3 scripts/update_oracle.py --backup-retention-report
```

The update creates an integrity-checked SQLite online backup, preserves environment
and volume, stops the old collector before starting the replacement and retains the
old container. A Linux file lock serializes deployment, rollback and cleanup.
Keep the terminal connected until completion. The build has a 20-minute bound;
Docker operations have individual timeouts. A minimum 1 GiB checkout free-space
check is a safeguard, not a guarantee that a large build/backup will fit.

Readiness observes `/api/status` for up to eleven minutes (plus a bounded Docker
call). It does **not** trigger collection. HTTP/database/collector failure after
the startup grace period, or no usable snapshot by the deadline, fails deployment
and restores the previous container. A fresh collection since container startup
reports `verified`. An active collector serving retained valid data reports
`retained`/DEGRADED at timeout; it remains running rather than looping rollbacks
during an upstream outage. Recheck after the scheduled retry. A degraded result is
not full verification. Inspect the printed manifest's `verification` field too.

Orderly shutdown gives an active collection up to 45 seconds to finish within the
Docker 60-second stop grace. Intentional cancellation is recorded as `shutdown`,
not an upstream failure. Abruptly abandoned runs remain distinguishable. Local
cycle/storage failures retry at the normal interval instead of silently killing
the collector task. The upstream interval remains 300 seconds; existing provider
rate limits, retry/backoff and the single shared-volume collector lock remain.

## Backup retention and rollback

```bash
# Dry run: list proposed names and archives, integrity-check recovery points.
sudo python3 scripts/update_oracle.py --backup-retention-report
# Only after reviewing that report:
sudo python3 scripts/update_oracle.py --prune-backups
```

Retention is operator-only. No deployment automatically prunes releases or archives. The apply command repeats the preview and requires DELETE. Use the same optional `--keep-releases 5 --keep-archives 10 --keep-days 45` on both commands to raise the defaults. Values below 3, 7 and 30 respectively are refused. The latest fully verified manifest and associated retained release receive extra protection when identifiable. Unreferenced tags without a matching verified obsolete rollback are inventory-only.

- Keep at least the newest **three usable, integrity-checked rollback containers**.
- Keep every recognized rollback point and archive **30 days old or newer**.
- Keep at least the newest **seven completed archives**, even if older than 30 days.
- Verify SQLite integrity, usable station data and locally available rollback images
  before deleting older recovery points. With fewer than three verified points,
  cleanup stops without deleting anything.
- Remove only recognized, stopped `fuelscope-rollback-<timestamp>` containers with
  restart disabled and the existing volume. No volume deletion and no forced removal.
- Remove only unused explicit `fuelscope:release-<timestamp>` tags belonging to those
  obsolete containers. Docker refuses images still used by another container.
- Preserve active/referenced images and mounted backup paths. Unknown, incomplete,
  corrupted, symlinked or hard-linked archives are left for manual investigation.
- Report free disk, observed reclaimed space and remaining archive storage. A dry run
  reclaims nothing. Image sharing and other processes affect observed free space.

When applied, these rules bound normal successful deployment accumulation by time/count, not a
hard byte quota. Failed/legacy archives, unresolved cleanup failures, unrelated
resources and older unlabelled images require review. Do not delete them blindly.
With infrequent releases, the seven-archive/three-point floor can retain personal
email data beyond 30 days. Unsubscribing removes live records; backup copies expire
through this policy. Restoring an old database can restore old consent/subscriptions:
disable delivery during a deliberate database restore and reconcile deletions before
enabling it again. Normal code rollback does not restore an old database.

Use the **exact manifest printed by your deployment**:

```bash
sudo python3 scripts/update_oracle.py --rollback backups/SELECTED_TIMESTAMP/deployment.json
sudo python3 scripts/server_health.py
```

Replace `SELECTED_TIMESTAMP`; it is not a real backup name. Code rollback keeps the
current volume/history. After SIGKILL, power loss or a failed recovery command,
first list container names/states. Never start two collectors. If `fuelscope` is
absent and the selected rollback container is stopped, the reviewed rollback command can restore the name and policy. When a replacement exists, it must match the manifest. It is parked with restart disabled. If an
unexpected container already occupies the name, investigate before removing it.

## Database retention

| Records | Policy |
|---|---|
| Station price history | Existing 365 days, unchanged |
| National observations and station-set coverage | Existing 35 days |
| Postcode/town cache | Remove entries older than the existing 30-day validity |
| Collection logs | 30 days |
| Unverified email requests | 48 hours; verification links still expire after 24 hours |
| Email observations and outbox metadata | 35 days, preserving the 30-day comparison window |
| Email abuse/delivery counters | 48 hours, preserving the rolling 24-hour limit |
| Verified subscriptions and consent | Until unsubscribe/deletion, unchanged |

Cleanup deletes at most 1,000 rows per operation, committing between operations.
Indexed expiration columns avoid full historical scans. The collector runs cleanup
after a cycle, outside snapshot publication; the independent email worker also
runs bounded cleanup hourly. Busy storage defers cleanup; records remain. A legacy
backlog drains across cycles. No automatic VACUUM or forced checkpoint is added.
SQLite WAL permits concurrent readers; existing 15-second write timeouts remain,
with a shorter 250ms housekeeping timeout. Long-lived external readers can prevent
WAL truncation: close database viewers before investigating persistent WAL growth.
Deleted pages are reusable; the file need not shrink after cleanup.

Storage depends on station count, fuel coverage, JSON metadata and email rules.
History stores at most one observation per station/fuel/UTC day; national data is
at collection cadence. Measure the health report rather than assume a fixed GB cap.
Browser-local notifications and preferences remain on the user's device.

## Restore a damaged database (exceptional, manual)

Prefer code rollback when the database is healthy. A database restore loses records
newer than the backup and can revive previously deleted subscriptions. Obtain an
encrypted safety copy, choose an integrity-checked `live.sqlite3`, and arrange for
email delivery to remain disabled until consent/deletion reconciliation is complete.
Do not change or rotate the email signing secret. No restoration is run by this release.

1. Stop `fuelscope` with `sudo docker stop --time 60 fuelscope`.
2. Run `sudo docker ps --filter volume=fuelscope-data`. There must be **no running
   container** using that volume before continuing. Do not start a collector helper.
3. Set the selected existing backup directory and existing image, then restore with
   a network-disabled Python helper. This preserves displaced database/WAL files:

```bash
BACKUP_DIR="$(pwd)/backups/SELECTED_TIMESTAMP"
IMAGE="$(sudo docker inspect --format '{{.Image}}' fuelscope)"
sudo docker run --rm -i --network none --entrypoint python \
  --mount type=volume,src=fuelscope-data,dst=/data \
  --mount "type=bind,src=$BACKUP_DIR,dst=/backup,readonly" "$IMAGE" - <<'PY'
from pathlib import Path
import datetime, os, shutil, sqlite3
from contextlib import closing
source = Path('/backup/live.sqlite3')
target = Path('/data/live.sqlite3')
assert source.is_file() and not source.is_symlink() and not target.is_symlink()
with closing(sqlite3.connect(source.as_uri()+'?mode=ro&immutable=1', uri=True)) as db:
    assert db.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
    assert db.execute('SELECT 1 FROM stations LIMIT 1').fetchone()
st = target.stat() if target.exists() else None
staging = Path('/data/live.restore-pending')
assert not staging.exists()
shutil.copyfile(source, staging)
os.chmod(staging, st.st_mode & 0o777 if st else 0o600)
if st: os.chown(staging, st.st_uid, st.st_gid)
preserved = Path('/data/pre-restore-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ'))
preserved.mkdir(mode=0o700)
for suffix in ('', '-wal', '-shm'):
    path = Path(str(target)+suffix)
    assert not path.is_symlink()
    if path.exists(): path.rename(preserved/path.name)
staging.rename(target)
print('Restored verified backup; displaced files retained. Reconcile email consent before starting delivery.')
PY
```

4. After consent/configuration review, start the existing container and run the health
   report. The next regular collector fetch updates prices. Keep the displaced files
   private and review them deliberately; automated retention does not delete them.

## Credentials and safe source exports

The reported ZIP contained real credentials. If it left your control, treat Fuel
Finder credentials as exposed even though this audit found no matching current
secrets in tracked source/builds or relevant historical configuration/document files.
This is a scoped check, not proof that every old blob or external archive is clean.

- Delete/restrict shared copies where possible. Never upload `.env`, database backups,
  OAuth responses, SSH keys or raw diagnostics to issues/chat/public repositories.
- Generate replacement Fuel Finder credentials through your official Fuel Finder
  account/support process. Portal rotation controls were not accessed here.
- Use `sudoedit .env` in the Oracle checkout; replace **only** the Fuel Finder client
  ID/secret. Do not paste them into shell arguments/history or screenshots. Protect
  the existing file with `chmod 600 .env`; do not overwrite it with `.env.example`.
- Deploy once using the normal update script. Verify `last_success` advances after
  startup and `verification=verified` at the next scheduled collection. This tests
  authentication and data access without a second collector or manual extra fetch.
- Revoke the exposed credentials as appropriate through the provider. If rotation
  invalidates them immediately, old rollback containers still contain old environment
  values and need reviewed credential replacement before they can collect again.
- Keep `EMAIL_TOKEN_SECRET` unchanged. Rotate other secrets only if actually exposed;
  token-secret rotation can invalidate existing verification/unsubscribe links.

On Windows, before sharing source:

```powershell
& .venv/Scripts/python.exe scripts/security_check.py
& .venv/Scripts/python.exe scripts/export_project.py FuelScope-source.zip
```

Alternatively run `export-review.bat` after setup. It generates a new review ZIP with a random suffix. The exporter includes only Git-tracked safe source paths, rejects symlinks and obvious
populated configuration, and refuses to overwrite an existing ZIP. Review/commit new
source before exporting; untracked work is intentionally omitted. Git ignores do not
protect an ordinary Explorer ZIP of the whole folder. Exports contain no dependencies:
run `npm ci` in `frontend` on the destination platform; never move Windows node_modules
to Linux. The Vite build permits only `VITE_API_BASE_URL` as public configuration.
The scanner reads current local credentials only for in-memory exact matching; it
prints paths/counts, never values. It is not a general secret-detection guarantee.

## Reboots, HTTPS, email and free-tier risks

```bash
sudo systemctl is-enabled docker nginx
sudo systemctl status docker nginx --no-pager
sudo docker inspect --format '{{.HostConfig.RestartPolicy.Name}}' fuelscope
sudo nginx -t
systemctl list-timers --all '*certbot*'
sudo /opt/certbot/bin/certbot certificates
# A staging renewal test, not read-only: run during a separately approved maintenance window.
sudo /opt/certbot/bin/certbot renew --dry-run
```

The existing container should use `unless-stopped` or `always`; deployment preserves
the policy. A deliberately stopped container may need the guarded recovery command
after reboot. Never start a retained rollback container alongside it. Review disabled
Docker/Nginx startup and configure it deliberately if necessary. This development
session did not inspect or modify the VM, Nginx config, timers or certificate hooks.
Certbot installation methods differ (systemd timer, snap timer or cron); verify the
installed method and Nginx renewal/reload hook. See the [official Certbot renewal
guide](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates).

The owner verified the six-hour cron schedule, Nginx reload deploy hook, webroot `/var/www/html` and `/etc/letsencrypt/renewal/132.145.21.179.conf`. A systemd timer might therefore be absent. The public TLS check uses trust validation. For this [short-lived IP certificate](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability), more than 84 hours left is valid, 24–84 hours is the monitoring window, and 24 hours or less needs prompt attention. These are local alert thresholds. The script distinguishes expiry from validation or connectivity failure. It checks a bounded tail of the current Certbot log for host-specific failures/successes in the last 24 hours. Unknown evidence cannot confirm cron success. Check cron and the log privately if time keeps falling. Never paste private keys.

For a future Python compatibility warning, record `/opt/certbot/bin/python --version` and `/opt/certbot/bin/certbot --version`. Before support ends, plan a separate approved change. Test a parallel virtual environment using a supported Python and compatible Certbot/plugins, back up configuration privately, validate a staging renewal and Nginx reload, then switch the cron executable only with approval. Retain the previous environment for rollback. Avoid changing system Python or upgrading the OS during application maintenance.

Brevo's existing enabled flag, key, sender, signed tokens and rolling daily limit
(normally 90) are preserved. HTTP 429 waits an hour; uncertain sends are not replayed
after restart, avoiding duplicates at the cost of possible missed delivery. Expired
price messages are not sent as current. Inspect aggregate states and the private
provider dashboard; never dump recipient rows, provider bodies or token-bearing links.
Do not send real tests without authorization or raise limits to solve provider errors.
Preserve provider suppression and disable account-level tracking. See [alerts](ALERTS.md).

Oracle may reclaim idle Always Free resources and capacity is not guaranteed; see
[Oracle's current Always Free policy](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm).
Keep an encrypted recovery copy outside the VM and secure configuration separately.
If the VM is reclaimed, inspect retained boot/block volumes before creating anything.
Restore only into confirmed free-tier capacity, reattach/recover data, restore the
same secrets, Nginx/TLS and one collector, then verify health before updating any
public backend address. Do not delete old volumes or select a paid shape by mistake.
No keepalive load, monitoring subscription or new running cost is introduced here.
