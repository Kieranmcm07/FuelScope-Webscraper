"""Nationwide statistics with explicit observation coverage, never fabricated history."""
import json
import threading
import time
from datetime import datetime, timedelta, timezone


class UKStatistics:
    def __init__(self, db):
        self.db, self.cached, self.until = db, None, 0
        self.lock = threading.Lock()

    def get(self):
        with self.lock:
            if self.cached is not None and time.monotonic() < self.until:
                return self.cached
            now = datetime.now(timezone.utc)
            since = now-timedelta(days=7)
            fuels = {}
            for fuel in ('E10', 'B7_STANDARD', 'E5'):
                current = self.db.search(None, None, 50, fuel, 'price')
                with self.db.connect() as conn:
                    rows = [dict(r) for r in conn.execute('SELECT * FROM uk_observations WHERE fuel=? AND observed_at>=? ORDER BY observed_at', (fuel, since.isoformat()))]
                    before = conn.execute('SELECT observed_at FROM uk_observations WHERE fuel=? AND observed_at<? ORDER BY observed_at DESC LIMIT 1', (fuel, since.isoformat())).fetchone()
                times = [datetime.fromisoformat(r['observed_at']) for r in rows]
                coverage = [datetime.fromisoformat(before[0])] if before else []
                coverage += times + [now]
                complete = bool(before and rows and all(r['eligible_count'] > 0 for r in rows) and
                                max((b-a).total_seconds() for a,b in zip(coverage,coverage[1:])) <= 600)
                candidates = [r for r in rows if r['lowest'] is not None]
                low = min(candidates, key=lambda r: (r['lowest'], r['observed_at'])) if candidates else None
                fuels[fuel] = {'average': sum(s['price'] for s in current)/len(current) if current else None,
                               'count': len(current), 'complete_seven_days': complete,
                               'observed_from': rows[0]['observed_at'] if rows else None,
                               'observed_to': rows[-1]['observed_at'] if rows else None,
                               'low': {'price': low['lowest'], 'station': json.loads(low['station']), 'observed_at': low['observed_at']} if low else None}
            self.cached = {'fuels': fuels, 'last_success': self.db.meta('last_success'), 'period_days': 7,
                           'coverage_note': 'Seven-day coverage requires recorded collections no more than ten minutes apart. Earlier chart history is not backfilled into these records.'}
            self.until = time.monotonic()+30
            return self.cached
