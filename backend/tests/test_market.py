from datetime import datetime, timedelta, timezone

import pytest

from backend.database import Database
from backend.market import breakdown, region
from backend.models import Price, Station
from backend.statistics import UKStatistics, history_range


def test_offline_geography_uses_coordinates_only():
    assert region(55.86, -4.25) == ('Scotland', None)
    assert region(51.507, -.128) == ('England', 'London')
    assert region(53.48, -2.24) == ('England', 'North West')
    assert region(51.48, -3.18) == ('Wales', None)
    assert region(54.60, -5.93) == ('Northern Ireland', None)
    assert region(None, None) == region(55, 2) == ('Unknown', None)


def test_market_preserves_outliers_and_exact_band_edges():
    rows = [dict(brand='BP', price=p, price_warning=p in (46.9, 500), latitude=55, longitude=2)
            for p in [46.9, 130, 139, 140, 140, 141, 152, 500]]
    market = breakdown(rows)
    assert market['median'] == 140 and market['below_average'] == 7
    assert market['bands'] == [1, 1, 0, 0, 0, 1, 3, 0, 0, 0, 0, 0, 2]
    assert market['nations'][0]['name'] == 'Unknown'
    assert market['nations'][0]['unusual'] == 2
    assert market['regions'] == []
    assert breakdown([])['median'] is None
    assert breakdown([])['bands'] == []


def test_snapshot_cache_and_eligibility(tmp_path):
    db = Database(tmp_path/'market.sqlite3')
    now = datetime.now(timezone.utc)
    def station(i, price, brand='BP', fuel='E10', closed=False):
        return Station(id=str(i), name=str(i), brand=brand, city='London', address='Road',
                       postcode='SW1A', latitude=55.86, longitude=-4.25, closed=closed,
                       prices=[Price(fuel=fuel, price=price, updated_at=now.isoformat())])
    db.snapshot([station(1,130),station(2,135,'British Petroleum'),station(3,145,'Other'),
                 station(4,1,closed=True),station(5,150,fuel='E5')], now.isoformat())
    stats = UKStatistics(db)
    board = stats.get('board')['fuels']['E10']
    assert 'history' not in board and 'market' not in board and stats.breakdowns is None
    item = stats.get('market')['fuels']['E10']
    assert item['count'] == 3 and item['average'] == pytest.approx(410/3)
    market = item['market']
    assert market['median'] == 135 and market['below_average'] == 2
    assert market['retailers'][0] == dict(name='BP', average=132.5, median=132.5, count=2,
                                         low=130, high=135, unusual=0)
    assert market['nations'][0]['name'] == 'Scotland'
    assert 'market' not in stats.get()['fuels']['E10']
    stats.until = 0
    assert market is stats.get('market')['fuels']['E10']['market']
    db.snapshot([station(1,147)], (now+timedelta(seconds=1)).isoformat())
    assert stats.get('market')['fuels']['E10']['count'] == 3
    stats.until = 0
    updated = stats.get('market')['fuels']['E10']
    assert updated['market']['median'] == 147 and updated['count'] == 1


def test_range_uses_all_observations_but_rejects_gaps():
    now = datetime.now(timezone.utc)
    rows = [dict(observed_at=(now-timedelta(minutes=i*5)).isoformat(),
                 eligible_count=2, average=131 if i==2 else 140) for i in range(5,-1,-1)]
    start = now-timedelta(minutes=20)
    result = history_range(rows, start, now)
    assert result['complete'] and result['low'] == 131 and result['high'] == 140
    assert not history_range(rows[:2]+rows[4:],start,now)['complete']
    assert not history_range(rows[1:],start,now)['complete']
    assert history_range([],start,now)['low'] is None
