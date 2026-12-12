"""Nationwide statistics with explicit observation coverage, never fabricated history."""
import json
import threading
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from .price_quality import historical_warning


def dashboard_history(records, now):
    """Actual hourly endpoint observations, with explicit gaps; no interpolated prices."""
    valid = [r for r in records if r['eligible_count'] > 0 and r['average'] is not None]
    changes = {'24h': None, '7d': None, '30d': None}
    if valid and valid[-1] is records[-1]:
        latest = valid[-1]
        end = datetime.fromisoformat(latest['observed_at'])
        if 0 <= (now-end).total_seconds() <= 600:
            for label, days in [('24h', 1), ('7d', 7), ('30d', 30)]:
                target = (end.astimezone(ZoneInfo('Europe/London'))-timedelta(days=days)).astimezone(timezone.utc)
                before = [r for r in valid if datetime.fromisoformat(r['observed_at']) <= target]
                if not before:
                    continue
                baseline = before[-1]
                start = datetime.fromisoformat(baseline['observed_at'])
                span = [r for r in records if baseline['observed_at'] <= r['observed_at'] <= latest['observed_at']]
                times = [datetime.fromisoformat(r['observed_at']) for r in span]
                if ((target-start).total_seconds() <= 600 and all(r['eligible_count'] > 0 and r['average'] is not None for r in span)
                        and all((b-a).total_seconds() <= 600 for a,b in zip(times,times[1:]))
                        and latest.get('cohort_hash') and all(r.get('cohort_hash') == latest['cohort_hash'] for r in span)):
                    changes[label] = {'coverage_verified': True, 'difference': latest['average']-baseline['average'],
                                      'from': baseline['observed_at'], 'to': latest['observed_at'],
                                      'from_count': baseline['eligible_count'], 'to_count': latest['eligible_count']}
    hourly = {}
    extra = {}
    for index, row in enumerate(records):
        hourly[row['observed_at'][:13]] = row
        if not row['eligible_count'] or row['average'] is None:
            extra[row['observed_at']] = row
        if index:
            previous = records[index-1]
            a, b = datetime.fromisoformat(previous['observed_at']), datetime.fromisoformat(row['observed_at'])
            if (b-a).total_seconds() > 600:
                extra[previous['observed_at']] = previous
                extra[row['observed_at']] = row
                gap = (a+(b-a)/2).isoformat()
                extra[gap] = {'observed_at': gap, 'average': None, 'eligible_count': 0}
    points = {r['observed_at']: r for r in hourly.values()}
    points.update(extra)
    return changes, [{'observed_at': r['observed_at'], 'average': r['average'] if r['eligible_count'] else None,
                       'count': r['eligible_count']} for _,r in sorted(points.items())]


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
            history_since = now-timedelta(days=30, hours=2)
            fuels = {}
            for fuel in ('E10', 'B7_STANDARD', 'E5'):
                current = self.db.search(None, None, 50, fuel, 'price')
                with self.db.connect() as conn:
                    recorded = [dict(r) for r in conn.execute('''SELECT o.*, c.cohort_hash FROM uk_observations o
                        LEFT JOIN uk_coverage c ON c.fuel=o.fuel AND c.observed_at=o.observed_at
                        WHERE o.fuel=? AND o.observed_at>=? ORDER BY o.observed_at''', (fuel, history_since.isoformat()))]
                rows = [r for r in recorded if r['observed_at'] >= since.isoformat()]
                earlier = [r for r in recorded if r['observed_at'] < since.isoformat()]
                before = earlier[-1] if earlier else None
                times = [datetime.fromisoformat(r['observed_at']) for r in rows]
                coverage = [datetime.fromisoformat(before['observed_at'])] if before else []
                coverage += times + [now]
                complete = bool(before and rows and all(r['eligible_count'] > 0 for r in rows) and
                                max((b-a).total_seconds() for a,b in zip(coverage,coverage[1:])) <= 600)
                candidates = [r for r in rows if r['lowest'] is not None]
                low = min(candidates, key=lambda r: (r['lowest'], r['observed_at'])) if candidates else None
                changes, history = dashboard_history(recorded, now)
                def extreme(index):
                    if not current:
                        return None
                    station = current[index]
                    return {'price': station['price'], 'station': station,
                            'tied_count': sum(s['price'] == station['price'] for s in current)}
                fuels[fuel] = {'average': sum(s['price'] for s in current)/len(current) if current else None,
                               'changes': changes, 'history': history,
                               'comparison_note': 'Changes require fresh, continuous observations and the same verified eligible station set throughout. Older records without station-set verification are not comparable.',
                               'current_lowest': extreme(0), 'current_highest': extreme(-1),
                               'flagged_count': sum(bool(s.get('price_warning')) for s in current),
                               'count': len(current), 'complete_seven_days': complete,
                               'observed_from': rows[0]['observed_at'] if rows else None,
                               'observed_to': rows[-1]['observed_at'] if rows else None,
                               'low': {'price_warning': historical_warning(low), 'price': low['lowest'], 'station': json.loads(low['station']), 'observed_at': low['observed_at']} if low else None}
            self.cached = {'fuels': fuels, 'last_success': self.db.meta('last_success'), 'period_days': 7,
                           'coverage_note': 'Seven-day coverage requires recorded collections no more than ten minutes apart. Earlier chart history is not backfilled into these records.'}
            self.until = time.monotonic()+30
            return self.cached
