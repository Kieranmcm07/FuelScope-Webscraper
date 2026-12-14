import hashlib
import json
import math
import sqlite3
import threading
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from .models import Station, utcnow
from .price_quality import flag_prices


def distance_miles(lat1, lon1, lat2, lon2):
    a, b = math.radians(lat1), math.radians(lat2)
    h = math.sin((b-a)/2)**2 + math.cos(a)*math.cos(b)*math.sin(math.radians(lon2-lon1)/2)**2
    return 3958.7613 * 2 * math.asin(min(1, math.sqrt(h)))


class Database:
    def __init__(self, path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        self._station_cache = None
        self._station_revision = None
        self._cache_lock = threading.Lock()
        with self.connect() as db:
            db.executescript("""
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS stations (id TEXT PRIMARY KEY, payload TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS history (
                    station_id TEXT NOT NULL, fuel TEXT NOT NULL, price REAL NOT NULL,
                    observed_at TEXT NOT NULL, updated_at TEXT NOT NULL,
                    PRIMARY KEY(station_id, fuel, observed_at));
                CREATE INDEX IF NOT EXISTS history_lookup ON history(station_id, fuel, observed_at);
                CREATE UNIQUE INDEX IF NOT EXISTS history_daily ON history(station_id, fuel, substr(observed_at,1,10));
                CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS geocache (query TEXT PRIMARY KEY, payload TEXT, created REAL);
                CREATE TABLE IF NOT EXISTS sync_runs (
                    id INTEGER PRIMARY KEY, started_at TEXT NOT NULL, finished_at TEXT,
                    outcome TEXT NOT NULL, duration_seconds REAL, request_count INTEGER,
                    station_count INTEGER, next_attempt TEXT);
                CREATE TABLE IF NOT EXISTS uk_coverage (
                    fuel TEXT NOT NULL, observed_at TEXT NOT NULL, cohort_hash TEXT NOT NULL,
                    PRIMARY KEY(fuel, observed_at));
                CREATE TABLE IF NOT EXISTS uk_observations (
                    fuel TEXT NOT NULL, observed_at TEXT NOT NULL, eligible_count INTEGER NOT NULL,
                    average REAL, lowest REAL, station TEXT,
                    PRIMARY KEY(fuel, observed_at));
                CREATE INDEX IF NOT EXISTS geocache_expiry ON geocache(created);
                CREATE INDEX IF NOT EXISTS sync_runs_retention ON sync_runs(started_at);
                CREATE INDEX IF NOT EXISTS history_retention ON history(observed_at);
                CREATE INDEX IF NOT EXISTS uk_coverage_retention ON uk_coverage(observed_at);
                CREATE INDEX IF NOT EXISTS uk_observations_retention ON uk_observations(observed_at);
            """)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=15)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    def meta(self, key):
        with self.connect() as db:
            row = db.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
        return row[0] if row else None

    def collection_status(self):
        # One SQLite read snapshot, without decoding every station for a health poll.
        with self.connect() as db:
            db.execute('BEGIN')
            meta = dict(db.execute("SELECT key,value FROM meta WHERE key IN ('last_success','sync_state')"))
            count = db.execute('SELECT count(*) FROM stations').fetchone()[0]
            return meta.get('last_success'), json.loads(meta.get('sync_state','{}')), count

    def snapshot(self, stations: list[Station], observed_at=None):
        if not stations or not any(s.prices for s in stations):
            raise ValueError('Refusing to replace the snapshot without any priced stations.')
        observed_at = observed_at or utcnow()
        with self.connect() as db:
            db.execute("DELETE FROM stations")
            for s in stations:
                s = s.model_copy(update={'prices': [p.model_copy(update={'retrieved_at': p.retrieved_at or observed_at}) for p in s.prices]})
                db.execute("INSERT INTO stations VALUES (?,?)", (s.id, s.model_dump_json()))
                for p in s.prices:
                    db.execute("""INSERT INTO history VALUES (?,?,?,?,?) ON CONFLICT DO UPDATE SET
                               price=excluded.price, observed_at=excluded.observed_at, updated_at=excluded.updated_at""",
                               (s.id, p.fuel, p.price, observed_at, p.updated_at))
            since = (datetime.now(timezone.utc) - timedelta(days=365)).isoformat()
            db.execute('DELETE FROM history WHERE observed_at < ?', (since,))
            db.execute("INSERT OR REPLACE INTO meta VALUES ('last_success',?)", (observed_at,))
            for fuel in ('E10', 'E5', 'B7_STANDARD'):
                eligible = [(s, p) for s in stations if not s.closed for p in s.prices if p.fuel == fuel]
                cohort = hashlib.sha256(json.dumps(sorted(s.id for s, _ in eligible), separators=(',', ':')).encode()).hexdigest()
                db.execute('INSERT OR REPLACE INTO uk_coverage VALUES (?,?,?)', (fuel, observed_at, cohort))
                lowest = min(eligible, key=lambda entry: (entry[1].price, entry[0].id)) if eligible else None
                record = None
                if lowest:
                    s, p = lowest
                    record = json.dumps({'id': s.id, 'name': s.name, 'brand': s.brand, 'address': s.address,
                                         'postcode': s.postcode, 'city': s.city, 'updated_at': p.updated_at})
                db.execute('INSERT OR REPLACE INTO uk_observations VALUES (?,?,?,?,?,?)',
                           (fuel, observed_at, len(eligible), sum(p.price for _, p in eligible)/len(eligible) if eligible else None,
                            lowest[1].price if lowest else None, record))
            db.execute('DELETE FROM uk_coverage WHERE observed_at < ?',
                       ((datetime.now(timezone.utc)-timedelta(days=35)).isoformat(),))
            db.execute('DELETE FROM uk_observations WHERE observed_at < ?',
                       ((datetime.now(timezone.utc)-timedelta(days=35)).isoformat(),))
        with self._cache_lock:
            self._station_cache = None

    def set_meta(self, key, value):
        with self.connect() as db:
            db.execute('INSERT OR REPLACE INTO meta VALUES (?,?)', (key, value))

    def start_run(self, started_at):
        with self.connect() as db:
            return db.execute("INSERT INTO sync_runs (started_at, outcome) VALUES (?, 'running')", (started_at,)).lastrowid

    def finish_run(self, run_id, outcome, duration, requests, station_count, next_attempt):
        with self.connect() as db:
            db.execute('''UPDATE sync_runs SET finished_at=?, outcome=?, duration_seconds=?, request_count=?,
                       station_count=?, next_attempt=? WHERE id=?''',
                       (utcnow(), outcome, round(duration, 3), requests, station_count, next_attempt, run_id))

    def station_snapshot(self):
        with self._cache_lock, self.connect() as db:
            db.execute('BEGIN')
            revision = db.execute("SELECT value FROM meta WHERE key='last_success'").fetchone()
            revision = revision[0] if revision else None
            if self._station_cache is None or revision != self._station_revision:
                stations = [json.loads(r[0]) for r in db.execute('SELECT payload FROM stations')]
                flag_prices(stations, distance_miles)
                self._station_cache = stations
                self._station_revision = revision
            return revision, self._station_cache

    def stations(self):
        return self.station_snapshot()[1]

    def search(self, lat, lon, radius, fuel, sort, ids=None, with_scope=False):
        found = []
        scope = {'in_area': 0, 'excluded_closed': 0, 'excluded_without_price': 0, 'older_price_count': 0}
        # UK search centres are 49–61° N, radius <=50 miles. A spherical cap
        # cannot extend farther than these angles. Keep the exact distance test.
        bounded = ids is None and lat is not None and lon is not None and 49<=lat<=61 and 0<=radius<=50
        if bounded:
            angle = radius / 3958.7613
            dy = math.degrees(angle) + 1e-9
            dx = math.degrees(math.asin(math.sin(angle)/math.cos(math.radians(lat)))) + 1e-9
        now = datetime.now(timezone.utc)
        for station in self.stations():
            if bounded and (abs(station['latitude']-lat)>dy or abs(station['longitude']-lon)>dx):
                continue
            if ids is not None and station['id'] not in ids:
                continue
            distance = distance_miles(lat, lon, station['latitude'], station['longitude']) if lat is not None and lon is not None else None
            if ids is None and distance is not None and distance > radius:
                continue
            scope['in_area'] += 1
            if station['closed']:
                scope['excluded_closed'] += 1
                continue
            price = next((p for p in station['prices'] if p['fuel'] == fuel), None)
            if not price:
                scope['excluded_without_price'] += 1
                continue
            age = now - datetime.fromisoformat(price['updated_at'].replace('Z', '+00:00'))
            scope['older_price_count'] += int(age.total_seconds() > 86400)
            found.append({**station, 'distance': distance, **price})
        sort = sort if lat is not None and lon is not None else 'price'
        found.sort(key=lambda s: (s[sort], (s['distance'] or 0) if sort == 'price' else s['price'], s['id']))
        return (found, scope) if with_scope else found

    def history(self, station_id, fuel, days):
        since = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        with self.connect() as db:
            # Last observation of each UTC day, not a fabricated/interpolated series.
            rows = db.execute("""SELECT substr(observed_at,1,10) AS date, price FROM history
                WHERE station_id=? AND fuel=? AND observed_at>=?
                GROUP BY substr(observed_at,1,10) HAVING observed_at=MAX(observed_at)
                ORDER BY date""", (station_id, fuel, since)).fetchall()
        return [dict(r) for r in rows]
