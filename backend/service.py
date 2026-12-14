import asyncio
import json
import logging
import time
from datetime import datetime, timedelta, timezone

from .models import utcnow
from .provider import FuelFinder, ProviderError, RateLimited
from .worker_lock import WorkerLock
from .housekeeping import housekeeping

log = logging.getLogger('fuelscope.sync')


def cycle_delay(interval, elapsed, failures=0, retry_seconds=None):
    """Normal cadence is start-to-start; outage delays apply after failure."""
    if retry_seconds is not None:
        return max(60, retry_seconds)
    if failures:
        return min(900, 60 * 2 ** min(failures - 1, 4))
    return max(0, interval - elapsed)


class SyncService:
    def __init__(self, db, settings, client):
        self.db, self.settings = db, settings
        self.provider = FuelFinder(settings, client)
        self.error = None
        self.warning = None
        self.refreshing = False
        self.next_refresh = None
        self.failures = 0
        self.sync_lock = asyncio.Lock()
        self.worker_active = False
        self.last_attempt = None
        self.stopping = False

    def _publish(self):
        self.db.set_meta('sync_state', json.dumps({
            'error': self.error, 'warning': self.warning, 'next_refresh': self.next_refresh,
            'last_attempt': self.last_attempt, 'failures': self.failures, 'refreshing': self.refreshing}))

    async def sync(self):
        # Skip duplicate triggers instead of queueing another identical pull.
        if self.sync_lock.locked():
            return None
        async with self.sync_lock:
            start = time.monotonic()
            self.last_attempt = utcnow()
            self.refreshing = True
            self.next_refresh = None
            try:
                self._publish()
                run_id = self.db.start_run(self.last_attempt)
            except Exception:
                self.refreshing = False
                self.failures += 1
                self.error = 'Local collection setup failed. Previous prices retained.'
                self.next_refresh = (datetime.now(timezone.utc)+timedelta(seconds=self.settings.refresh_seconds)).isoformat()
                self._publish()
                raise
            requests_before = self.provider.request_count
            outcome, station_count, cooldown = 'validation_error', None, None
            try:
                stations = await self.provider.fetch()
                previous = sum(bool(s['prices']) for s in self.db.stations())
                current = sum(bool(s.prices) for s in stations)
                self.warning = self.provider.warning
                # Never freeze an older market picture indefinitely after genuine
                # closures or changes in availability in a complete validated fetch.
                if previous and current < previous * 0.7:
                    self.warning = f'Available-price coverage changed from {previous} to {current} stations. Comparisons use the latest complete response.'
                await asyncio.to_thread(self.db.snapshot, stations)
                station_count = len(stations)
                self.error, self.failures, outcome = None, 0, 'success'
            except RateLimited as exc:
                cooldown = exc.seconds
                self.failures += 1
                self.error, outcome = str(exc), 'throttled'
            except ProviderError as exc:
                self.failures += 1
                self.error, outcome = str(exc), 'upstream_error'
            except asyncio.CancelledError:
                outcome = 'shutdown' if self.stopping else 'interrupted'
                if not self.stopping:
                    self.error = 'Collection was interrupted; the last valid snapshot is retained.'
                    self.failures += 1
                raise
            except Exception:
                self.failures += 1
                self.error = 'The refresh could not be validated. Previous prices are retained; check the API documentation and server configuration.'
            finally:
                elapsed = time.monotonic() - start
                delay = cycle_delay(self.settings.refresh_seconds, elapsed, self.failures, cooldown)
                self.next_refresh = (datetime.now(timezone.utc) + timedelta(seconds=delay)).isoformat()
                self.refreshing = False
                self._publish()
                requests = self.provider.request_count - requests_before
                self.db.finish_run(run_id, outcome, elapsed, requests, station_count, self.next_refresh)
                # Fixed fields only: no exception text, bodies, IDs or headers.
                log.info('sync outcome=%s duration=%.2fs requests=%d stations=%s overrun=%s next=%s',
                         outcome, elapsed, requests, station_count, elapsed > self.settings.refresh_seconds, self.next_refresh)
            return delay

    async def run(self):
        lock = WorkerLock(self.settings.data_dir / 'fuel-finder.collector.lock')
        try:
            while not lock.acquire():
                await asyncio.sleep(5)
            self.worker_active = True
            # Only the lock owner can resolve runs abandoned by an earlier process.
            with self.db.connect() as conn:
                conn.execute("UPDATE sync_runs SET outcome='interrupted', finished_at=? WHERE outcome='running'", (utcnow(),))
            saved = json.loads(self.db.meta('sync_state') or '{}')
            self.failures = saved.get('failures', 0)
            self.error = saved.get('error')
            # A restart must not clear an outstanding Retry-After or outage delay.
            deadline = saved.get('next_refresh')
            if deadline:
                if not self.failures and saved.get('last_attempt'):
                    deadline = (datetime.fromisoformat(saved['last_attempt']) + timedelta(seconds=self.settings.refresh_seconds)).isoformat()
                self.next_refresh = deadline
                await asyncio.sleep(max(0, (datetime.fromisoformat(deadline)-datetime.now(timezone.utc)).total_seconds()))
            while not self.stopping:
                try:
                    delay = await self.sync()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    # A temporary local storage failure must not permanently kill
                    # the collector task while the HTTP process appears available.
                    log.warning('Collector cycle failed locally; retrying after the normal interval. No private details logged.')
                    delay = self.settings.refresh_seconds
                maintenance_started = time.monotonic()
                try:
                    await asyncio.to_thread(housekeeping, self.db.path)
                except Exception:
                    log.warning('Housekeeping deferred; records retained.')
                await asyncio.sleep(max(0, (delay or 0) - (time.monotonic()-maintenance_started)))
        finally:
            self.worker_active = False
            lock.release()

    def status(self):
        last, shared, count = self.db.collection_status()
        now = datetime.now(timezone.utc)
        age = (now-datetime.fromisoformat(last)).total_seconds() if last else None
        # A poll at the cadence boundary must not announce an outage during the
        # normal full-feed publication window. Never use retailer change age here.
        stale = age is None or age > self.settings.refresh_seconds*2+60
        attempt = shared.get('last_attempt')
        active_attempt = bool(shared.get('refreshing') and attempt and
                              (now-datetime.fromisoformat(attempt)).total_seconds() < 900)
        state = 'unavailable' if not last else 'delayed' if stale else 'retrying' if shared.get('failures') else 'collecting' if active_attempt else 'current'
        if not self.settings.sync_enabled:
            state = 'disabled'
        return {'mode': self.settings.mode, 'last_success': last,
                'database_available': True, 'station_count': count,
                'recent_failures': shared.get('failures', 0),
                'next_refresh': shared.get('next_refresh'), 'last_attempt': shared.get('last_attempt'),
                'refreshing': self.refreshing or active_attempt, 'collector_active': self.worker_active,
                'collection_state': state, 'snapshot_age_seconds': round(age) if age is not None else None,
                'error': shared.get('error'), 'warning': shared.get('warning'), 'stale': stale,
                'configuration_notice': self.settings.configuration_notice,
                'refresh_seconds': self.settings.refresh_seconds, 'server_time': utcnow(),
                'tile_url': self.settings.tile_url}
