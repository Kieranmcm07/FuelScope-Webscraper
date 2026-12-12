"""Nationwide statistics with explicit observation coverage, never fabricated history."""
import json
import math
import threading
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from .market import breakdown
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


def history_range(records, since, now):
    rows = [r for r in records if r['observed_at'] >= since.isoformat()]
    previous = next((r for r in reversed(records) if r['observed_at'] < since.isoformat()), None)
    valid = [r for r in rows if r['eligible_count'] and r['average'] is not None]
    times = [datetime.fromisoformat(r['observed_at']) for r in rows]
    complete = bool(previous and previous['eligible_count'] and rows and len(valid) == len(rows)
                    and all(0 <= (b-a).total_seconds() <= 600 for a,b in zip(
                        [datetime.fromisoformat(previous['observed_at'])]+times, times+[now])))
    values = [r['average'] for r in valid]
    return dict(start=since.isoformat(), complete=complete, observations=len(valid),
                low=min(values, default=None), high=max(values, default=None),
                first=valid[0]['observed_at'] if valid else None,
                last=valid[-1]['observed_at'] if valid else None)


class UKStatistics:
    def __init__(self, db):
        self.db, self.cached, self.until = db, None, 0
        self.lock = threading.Lock()
        self.current = self.breakdowns = None

    def get(self, view=None):
        with self.lock:
            if self.cached is None or time.monotonic() >= self.until:
                self._refresh()
            if view == 'board':
                return {**self.cached, 'fuels': {
                    f: {k:v for k,v in item.items() if k not in ('history','current_lowest','current_highest','ranges')}
                    for f,item in self.cached['fuels'].items()}}
            if view != 'market':
                return self.cached
            if self.breakdowns is None:
                self.breakdowns = {f: breakdown(rows) for f, rows in self.current.items()}
            return {**self.cached, 'fuels': {
                f: {**item, 'market': self.breakdowns[f]} for f,item in self.cached['fuels'].items()}}

    def _refresh(self):
        now = datetime.now(timezone.utc)
        since = now-timedelta(days=7)
        history_since = now-timedelta(days=30, hours=2)
        revision, stations = self.db.station_snapshot()
        if self.cached is None or revision != self.cached['last_success']:
            # Build one ordered index for all three fuels per publication. Match
            # Database.search (first available price per fuel, closed excluded).
            self.current = {fuel: [] for fuel in ('E10', 'B7_STANDARD', 'E5')}
            for station in stations:
                if station['closed']:
                    continue
                seen = set()
                for price in station['prices']:
                    fuel = price['fuel']
                    if fuel in self.current and fuel not in seen:
                        self.current[fuel].append({**station, 'distance': None, **price})
                        seen.add(fuel)
            for rows in self.current.values():
                rows.sort(key=lambda s: (s['price'], s['id']))
            self.breakdowns = None
        fuels = {}
        with self.db.connect() as conn:
            conn.execute('BEGIN')
            for fuel, current in self.current.items():
                recorded = [dict(r) for r in conn.execute("""SELECT o.*, c.cohort_hash FROM uk_observations o
                    LEFT JOIN uk_coverage c ON c.fuel=o.fuel AND c.observed_at=o.observed_at
                    WHERE o.fuel=? AND o.observed_at BETWEEN ? AND ? ORDER BY o.observed_at""",
                    (fuel, history_since.isoformat(), revision or now.isoformat()))]
                ranges = {str(days): history_range(recorded, now-timedelta(days=days), now) for days in (7,30)}
                rows = [r for r in recorded if r['observed_at'] >= since.isoformat()]
                complete = ranges['7']['complete']
                candidates = [r for r in rows if r['lowest'] is not None]
                low = min(candidates, key=lambda r: (r['lowest'], r['observed_at'])) if candidates else None
                changes, history = dashboard_history(recorded, now)
                def extreme(index):
                    if not current:
                        return None
                    station = current[index]
                    return {'price': station['price'], 'station': station,
                            'tied_count': sum(s['price'] == station['price'] for s in current)}
                fuels[fuel] = {'ranges': ranges, 'average': math.fsum(s['price'] for s in current)/len(current) if current else None,
                               'changes': changes, 'history': history,
                               'comparison_note': 'Changes require fresh, continuous observations and the same verified eligible station set throughout. Older records without station-set verification are not comparable.',
                               'current_lowest': extreme(0), 'current_highest': extreme(-1),
                               'flagged_count': sum(bool(s.get('price_warning')) for s in current),
                               'count': len(current), 'complete_seven_days': complete,
                               'observed_from': rows[0]['observed_at'] if rows else None,
                               'observed_to': rows[-1]['observed_at'] if rows else None,
                               'low': {'price_warning': historical_warning(low), 'price': low['lowest'], 'station': json.loads(low['station']), 'observed_at': low['observed_at']} if low else None}
        self.cached = {'fuels': fuels, 'last_success': revision, 'period_days': 7,
                       'coverage_note': 'Seven-day coverage requires recorded collections no more than ten minutes apart. Earlier chart history is not backfilled into these records.'}
        self.until = time.monotonic()+30
        return self.cached
