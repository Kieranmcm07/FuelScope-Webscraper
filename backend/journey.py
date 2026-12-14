"""Read-only national station index for private, in-browser GPX matching."""
import gzip
import json
from threading import Lock

from fastapi import HTTPException, Response


class JourneyIndex:
    def __init__(self, db):
        self.db = db
        self.lock = Lock()
        self.revision = None
        self.cache = {}

    def response(self, fuel, compressed):
        # At most three versions of the same collection, one per fuel.
        with self.lock:
            stamp, stations = self.db.station_snapshot()
            if not stamp:
                raise HTTPException(503, 'No station snapshot available.')
            if stamp != self.revision:
                self.cache.clear()
                self.revision = stamp
            if fuel not in self.cache:
                rows = []
                for s in stations:
                    if s['closed']:
                        continue
                    p = next((item for item in s['prices'] if item['fuel'] == fuel), None)
                    if p:
                        rows.append(dict(id=s['id'], latitude=s['latitude'], longitude=s['longitude'],
                                         brand=s['brand'], name=s['name'], postcode=s['postcode'],
                                         price=p['price'], updated_at=p['updated_at'],
                                         price_warning=bool(p.get('price_warning'))))
                # Fail closed instead of silently truncating a national sample.
                if len(rows) > 20000:
                    raise HTTPException(503, 'Station index exceeds the supported limit.')
                raw = json.dumps(dict(last_success=stamp, fuel=fuel, stations=rows),
                                 separators=(',', ':'), ensure_ascii=False).encode()
                if len(raw) > 8 * 1024 * 1024:
                    raise HTTPException(503, 'Station index exceeds the supported limit.')
                self.cache[fuel] = raw, gzip.compress(raw, compresslevel=3)
            raw, packed = self.cache[fuel]
        headers = {'Vary': 'Accept-Encoding'}
        if compressed:
            headers['Content-Encoding'] = 'gzip'
        return Response(packed if compressed else raw, media_type='application/json', headers=headers)
