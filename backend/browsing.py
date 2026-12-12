"""Bounded viewport responses from the local validated snapshot, never upstream APIs."""
import math
from datetime import datetime, timezone


def viewport_result(db, fuel, south, west, north, east, zoom):
    eligible, scope = db.search(None, None, 50, fuel, 'price', with_scope=True)
    stations = [s for s in eligible if south <= s['latitude'] <= north and west <= s['longitude'] <= east]
    raw = [s for s in db.stations() if south <= s['latitude'] <= north and west <= s['longitude'] <= east]
    scope = {'in_area': len(raw), 'excluded_closed': sum(s['closed'] for s in raw),
             'excluded_without_price': sum(not s['closed'] and not any(p['fuel']==fuel for p in s['prices']) for s in raw),
             'older_price_count': sum((datetime.now(timezone.utc)-datetime.fromisoformat(s['updated_at'].replace('Z','+00:00'))).total_seconds()>86400 for s in stations)}
    scale = 256 * 2 ** zoom
    cells = {}
    width = 144
    while True:
        cells = {}
        for s in stations:
            x = (s['longitude'] + 180) / 360 * scale
            sine = math.sin(math.radians(s['latitude']))
            y = (.5 - math.log((1+sine)/(1-sine)) / (4*math.pi)) * scale
            key = (int(x // width), int(y // (width * .55)))
            cells.setdefault(key, []).append(s)
        if len(cells) <= 180:
            break
        width *= 1.5
    clusters = []
    for key, members in cells.items():
        clusters.append({
            'id': f'{zoom}:{width}:{key}', 'count': len(members),
            'latitude': sum(s['latitude'] for s in members)/len(members),
            'longitude': sum(s['longitude'] for s in members)/len(members),
            'price': min(s['price'] for s in members),
            # Members preserve the price order of the eligible list.
            'price_warning': bool(members[0].get('price_warning')),
            'bounds': [[min(s['latitude'] for s in members), min(s['longitude'] for s in members)],
                       [max(s['latitude'] for s in members), max(s['longitude'] for s in members)]],
            'station': members[0] if len(members) == 1 else None,
            # Co-located forecourts remain selectable at maximum zoom.
            'members': members if zoom >= 18 else [],
        })
    return {'stations': stations[:80], 'count': len(stations), 'listing_limited': len(stations) > 80,
            'cheapest': stations[0] if stations else None,
            'average': round(sum(s['price'] for s in stations)/len(stations), 2) if stations else None,
            'clusters': clusters, 'scope': scope, 'comparison': 'viewport'}
