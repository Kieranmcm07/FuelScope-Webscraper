"""Snapshot-scoped price samples, independent of search filters and the collector."""
import math
from collections import Counter, OrderedDict, defaultdict
from threading import Lock

from .market import summarise

MAX_CELLS = 400
PAGE_SIZE = 30
MIN_SAMPLE = 3
MAX_GRIDS = 6


def tile(lat, lon, level):
    """Global Web Mercator grid, fixed to the world rather than the viewport."""
    scale = 1 << level
    return (math.floor((lon + 180) / 360 * scale),
            math.floor((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * scale))


def window(south, west, north, east, zoom):
    level = min(15, zoom + (3 if zoom <= 6 else 2))
    while True:
        left, top = tile(north, west, level)
        right, bottom = tile(south, east, level)
        if (right-left+1)*(bottom-top+1) <= MAX_CELLS:
            return level, range(left, right+1), range(top, bottom+1)
        level -= 1  # coarsen the whole view, never truncate a sample


def aggregate(stations, fuel, level):
    groups, available = defaultdict(list), Counter()
    for station in stations:
        if station['closed']:
            continue
        key = tile(station['latitude'], station['longitude'], level)
        available[key] += 1
        # Same first eligible report per station as UKStatistics.
        price = next((p for p in station['prices'] if p['fuel'] == fuel), None)
        if price:
            groups[key].append(dict(id=station['id'], name=station['name'], brand=station['brand'],
                                    postcode=station['postcode'], city=station['city'],
                                    latitude=station['latitude'], longitude=station['longitude'],
                                    price=price['price'], price_warning=bool(price.get('price_warning'))))
    count = sum(map(len, groups.values()))
    mean = math.fsum(row['price'] for rows in groups.values() for row in rows)/count if count else None
    for rows in groups.values():
        rows.sort(key=lambda row: (row['price'], row['id']))
    cells = {}
    for summary in summarise(groups):
        x, y = key = summary.pop('name')
        cells[key] = dict(summary, x=x, y=y, available=available[key],
                          difference=summary['average']-mean, sparse=summary['count'] < MIN_SAMPLE)
    return mean, count, cells, groups


class PriceGrid:
    def __init__(self, db):
        self.db = db
        self.lock = Lock()
        self.revision = None
        self.grids = OrderedDict()

    def grid(self, fuel, level):
        # Serialise cold builds only against other map readers. station_snapshot
        # releases its DB transaction before any aggregation takes place.
        with self.lock:
            revision, stations = self.db.station_snapshot()
            if revision != self.revision:
                self.grids.clear()
                self.revision = revision
            key = fuel, level
            if key not in self.grids:
                self.grids[key] = aggregate(stations, fuel, level)
                if len(self.grids) > MAX_GRIDS:
                    self.grids.popitem(last=False)
            self.grids.move_to_end(key)
            return revision, self.grids[key]

    def view(self, fuel, south, west, north, east, zoom):
        level, xs, ys = window(south, west, north, east, zoom)
        revision, (mean, count, cells, groups) = self.grid(fuel, level)
        visible = []
        for x in xs:
            for y in ys:
                key = x, y
                if key not in cells:
                    continue
                # Anchor on an observed site in view. Statistics cover the entire
                # cell, including sites past the screen edge. Never fill polygons.
                sites = (s for s in groups[key] if south <= s['latitude'] <= north
                         and west <= s['longitude'] <= east)
                site = min(sites, key=lambda s: s['id'], default=None)
                if site:
                    visible.append(dict(cells[key], lat=site['latitude'], lon=site['longitude'],
                                        label=(site['city'] or site['postcode'] or site['name'])[:60]))
        return dict(fuel=fuel, level=level, last_success=revision, average=mean, count=count,
                    minimum=MIN_SAMPLE, cells=visible)

    def page(self, fuel, level, x, y, revision, offset):
        stamp, (_, _, _, groups) = self.grid(fuel, level)
        if stamp != revision:
            return None
        rows = groups.get((x, y), [])
        return dict(count=len(rows), stations=[
            dict(id=s['id'], name=s['name'], brand=s['brand'], postcode=s['postcode'],
                 price=s['price'], price_warning=s['price_warning'])
            for s in rows[offset:offset+PAGE_SIZE]])
