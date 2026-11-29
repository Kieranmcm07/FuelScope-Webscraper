"""One controlled read-only upstream collection; no credentials or response bodies printed."""
import asyncio
import json
import sqlite3
from datetime import datetime, timezone

import httpx

from .config import Settings
from .database import Database
from .service import SyncService
from .worker_lock import WorkerLock


async def main():
    settings = Settings.from_env()
    if settings.mode != 'live' or not settings.client_id or not settings.client_secret:
        raise SystemExit('Live verification requires configured production credentials.')
    lock = WorkerLock(settings.data_dir / 'fuel-finder.collector.lock')
    if not lock.acquire():
        raise SystemExit('Another collector is active. Use its sync status; do not start a second pull.')
    try:
        db = Database(settings.data_dir / 'live.sqlite3')
        schedule = json.loads(db.meta('sync_state') or '{}')
        deadline = schedule.get('next_refresh')
        if deadline and datetime.fromisoformat(deadline) > datetime.now(timezone.utc):
            raise SystemExit('A refresh or retry is already scheduled. Wait until that attempt is due before verifying again.')
        # A SQLite-consistent backup preserves all prior history before verification.
        with db.connect() as source, sqlite3.connect(settings.data_dir / 'live.before-verification.sqlite3') as backup:
            source.backup(backup)
        async with httpx.AsyncClient(timeout=30, headers={'User-Agent': 'FuelScope/1.1'}) as client:
            service = SyncService(db, settings, client)
            service.failures = schedule.get('failures', 0)
            service.worker_active = True
            await service.sync()
            with db.connect() as conn:
                run = dict(conn.execute('SELECT outcome, duration_seconds, request_count, station_count FROM sync_runs ORDER BY id DESC LIMIT 1').fetchone())
            print(json.dumps(run))
            if service.error:
                print(service.error)
                raise SystemExit(1)
    finally:
        lock.release()


if __name__ == '__main__':
    asyncio.run(main())
