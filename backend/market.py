"""Current-snapshot breakdowns for UKStatistics. No network or database writes."""
import gzip
import json
import math
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
from statistics import median

# ONS January 2021 ITL1. See scripts/build_market_regions.py for provenance.
ENGLISH = dict(zip(('TL'+c for c in 'CDEFGHIJK'), (
    'North East', 'North West', 'Yorkshire and The Humber', 'East Midlands',
    'West Midlands', 'East of England', 'London', 'South East', 'South West')))
NATIONS = {'TLL': 'Wales', 'TLM': 'Scotland', 'TLN': 'Northern Ireland'}


@lru_cache(maxsize=1)
def boundaries():
    try:
        with gzip.open(Path(__file__).with_name('itl1-2021.json.gz')) as source:
            return json.load(source)
    except (OSError, EOFError, ValueError):
        # Missing geography must not take down the national dashboard.
        return {}


@lru_cache(maxsize=12000)
def region(lat, lon):
    if lat is None or lon is None or not (49 <= lat <= 61 and -9 <= lon <= 3):
        return 'Unknown', None
    spans = boundaries().get(str(math.floor(lat*1000)), ())
    matches = [code for left, right, code in spans if left < lon*100000 < right]
    code = matches[0] if len(matches) == 1 else None
    if code in ENGLISH:
        return 'England', ENGLISH[code]
    return NATIONS.get(code, 'Unknown'), None


ALIASES = {'british petroleum': 'BP', 'wm morrison': 'Morrisons', 'morrison': 'Morrisons',
           'sainsburys': "Sainsbury's", 'sainsbury': "Sainsbury's", 'apple green': 'Applegreen',
           'co op': 'Co-op', 'coop': 'Co-op', 'unbranded': 'Independent'}


def retailer(brand):
    # Exact aliases only. Never infer ownership from the operator or address.
    name = ' '.join((brand or '').split()) or 'Brand not supplied'
    key = name.casefold().replace('’', "'")
    return ALIASES.get(key, name)


def summarise(groups):
    for name, group in groups.items():
        if not group:
            continue
        prices = [p['price'] for p in group]  # already in ascending order
        yield dict(name=name, count=len(prices), average=math.fsum(prices)/len(prices),
                   median=median(prices), low=prices[0], high=prices[-1],
                   unusual=sum(bool(p.get('price_warning')) for p in group))


def breakdown(current):
    """All validated reports count, including unusual ones. End bands are open."""
    retailers, nations, regions = defaultdict(list), defaultdict(list), defaultdict(list)
    prices = [row['price'] for row in current]
    middle = median(prices) if prices else None
    first = math.floor((middle or 0)/2)*2 - 10
    bands = [0]*13
    names = {}
    for row in current:
        name = retailer(row['brand'])
        retailers[names.setdefault(name.casefold(), name)].append(row)
        country, area = region(row['latitude'], row['longitude'])
        nations[country].append(row)
        if area:
            regions[area].append(row)
        index = math.floor((row['price']-first)/2)+1
        bands[max(0, min(index, len(bands)-1))] += 1
    average = math.fsum(prices)/len(prices) if prices else None
    return dict(median=middle, below_average=sum(p < average for p in prices),
                first_band=first, bands=bands if prices else [],
                retailers=list(summarise(retailers)), nations=list(summarise(nations)),
                regions=list(summarise(regions)))
