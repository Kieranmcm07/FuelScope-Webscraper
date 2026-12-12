"""Advisory labels on validated prices. Never change eligibility or stored prices."""
from collections import defaultdict
from statistics import median


def flag_prices(stations, distance_miles):
    groups = defaultdict(list)
    for station in stations:
        if not station['closed']:
            for price in station['prices']:
                groups[price['fuel']].append((station, price))
    for rows in groups.values():
        if len(rows) < 30:
            continue
        typical = median(p['price'] for _, p in rows)
        spread = median(abs(p['price']-typical) for _, p in rows)
        threshold = max(30, typical*.25, 6*spread)
        for station, price in rows:
            value = price['price']
            if abs(value-typical) < threshold:
                continue
            lat, lon = station['latitude'], station['longitude']
            nearby = [p['price'] for other, p in rows if other is not station
                      and abs(other['latitude']-lat) < .15 and abs(other['longitude']-lon) < .31
                      and distance_miles(lat, lon, other['latitude'], other['longitude']) <= 10]
            if len(nearby) >= 5:
                local = median(nearby)
                unusual = abs(value-local) >= max(25, local*.20) and (value-local)*(value-typical) > 0
            else:
                unusual = abs(value-typical) >= typical*.40
            if unusual:
                price['price_warning'] = True


def historical_warning(row):
    # Historical aggregate records lack station-level distributions.
    return bool(row['eligible_count'] >= 30 and row['average']
                and row['average']-row['lowest'] >= max(30, .40*row['average']))
