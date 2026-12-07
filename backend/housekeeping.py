"""Small indexed transactions; never touches fuel history or verified consent."""
import sqlite3
import time
from datetime import datetime, timezone

DAY = 86400
BATCH = 1000


def housekeeping(path, *, now=None, email_only=False):
    now = time.time() if now is None else now
    conn = sqlite3.connect(path, timeout=0.25)
    removed = 0
    try:
        tables = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        jobs = []
        if not email_only:
            cutoff = datetime.fromtimestamp(now - 30*DAY, timezone.utc).isoformat()
            jobs += [('geocache', 'created < ?', (now-30*DAY,)),
                     ('sync_runs', 'started_at < ?', (cutoff,))]
        if 'email_rules' in tables:
            expired = 'rule_id IN (SELECT id FROM email_rules WHERE verified IS NULL AND created < ? LIMIT 1000)'
            jobs += [('email_outbox', expired, (now-2*DAY,)),
                     ('email_rules', 'verified IS NULL AND created < ?', (now-2*DAY,)),
                     ('email_outbox', 'created < ?', (now-35*DAY,)),
                     ('email_observations', 'observed < ?', (now-35*DAY,)),
                     ('email_rates', 'at < ?', (now-2*DAY,))]
        for table, condition, params in jobs:
            if table not in tables:
                continue
            # Commit each bounded batch, allowing collector/email writes between jobs.
            with conn:
                removed += conn.execute(f'DELETE FROM {table} WHERE rowid IN (SELECT rowid FROM {table} WHERE {condition} LIMIT ?)', (*params, BATCH)).rowcount
        return removed
    finally:
        conn.close()
