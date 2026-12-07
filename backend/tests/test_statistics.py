import json
from datetime import datetime,timedelta,timezone
from backend.database import Database
from backend.models import Station,Price
from backend.statistics import UKStatistics


def test_partial_history_and_unusual_valid_prices_are_not_hidden(tmp_path):
    db=Database(tmp_path/'test.sqlite3');now=datetime.now(timezone.utc).isoformat()
    def station(id,price,closed=False):
        return Station(id=id,name=id,brand='Independent',address='Test road',postcode='TEST',city='Test',latitude=55,longitude=-3,closed=closed,prices=[Price(fuel='E10',price=price,updated_at=now)])
    db.snapshot([station('low',20),station('normal',140),station('closed',1,True)],now)
    item=UKStatistics(db).get()['fuels']['E10']
    assert item['average']==80 and item['count']==2
    assert item['low']['price']==20 and not item['complete_seven_days']
    assert item['low']['station']['updated_at']==now
    assert UKStatistics(db).get()['fuels']['B7_STANDARD']['low'] is None


def test_seven_day_claim_requires_continuous_recorded_coverage(tmp_path):
    db=Database(tmp_path/'test.sqlite3');now=datetime.now(timezone.utc)
    start=now-timedelta(days=7,minutes=5)
    records=[('E10',(start+timedelta(minutes=i*5)).isoformat(),1,140,140,json.dumps({'name':'Test'})) for i in range(2018)]
    with db.connect() as conn:
        conn.executemany('INSERT INTO uk_observations VALUES (?,?,?,?,?,?)',records)
    assert UKStatistics(db).get()['fuels']['E10']['complete_seven_days']
    with db.connect() as conn:
        conn.execute('DELETE FROM uk_observations WHERE observed_at>? AND observed_at<?',((now-timedelta(days=2,minutes=30)).isoformat(),(now-timedelta(days=2)).isoformat()))
    assert not UKStatistics(db).get()['fuels']['E10']['complete_seven_days']


def test_dashboard_trends_require_continuous_fresh_records_and_preserve_chart_gaps():
    from backend.statistics import dashboard_history
    now = datetime.now(timezone.utc)
    start = now-timedelta(days=7)
    rows = [{'observed_at': (start+timedelta(minutes=5*i)).isoformat(), 'average': 140+i/1000, 'eligible_count': 100, 'cohort_hash': 'same-stations'} for i in range(2017)]
    changes, points = dashboard_history(rows, now)
    assert abs(changes['24h']['difference']-.288) < 1e-8
    assert abs(changes['7d']['difference']-2.016) < 1e-8
    assert len(points) <= 170
    assert all(p['average'] in [r['average'] for r in rows] for p in points)
    assert all(c is None for c in dashboard_history(rows, now+timedelta(minutes=11))[0].values())
    broken = rows[:1900]+rows[1905:]
    changes, points = dashboard_history(broken, now)
    assert changes == {'24h': None, '7d': None, '30d': None}
    assert any(p['average'] is None for p in points)
    empty = {**rows[-1], 'eligible_count': 0, 'average': None}
    assert dashboard_history(rows[:-1]+[empty], now)[0] == {'24h': None, '7d': None, '30d': None}
    assert dashboard_history([],now) == ({'24h':None,'7d':None,'30d':None},[])


def test_dashboard_price_range_includes_outliers_and_ties(tmp_path):
    db=Database(tmp_path/'ranges.sqlite3');now=datetime.now(timezone.utc).isoformat()
    stations=[Station(id=str(i),name=str(i),brand='Independent',address='Test road',postcode='TEST',city='Test',latitude=55,longitude=-3,prices=[Price(fuel='E10',price=value,updated_at=now)]) for i,value in enumerate([20,140,250,250])]
    db.snapshot(stations,now)
    stats=UKStatistics(db);item=stats.get()['fuels']['E10']
    assert item['current_lowest']['price']==20
    assert item['current_highest']['price']==250
    assert item['current_highest']['tied_count']==2
    assert item['count']==4
    assert item['changes']=={'24h':None,'7d':None,'30d':None}
    assert len(item['history'])==1
    assert stats.get() is stats.cached


def test_comparison_rejects_missing_or_changed_station_sets_and_accepts_recorded_month():
    from backend.statistics import dashboard_history
    now = datetime.now(timezone.utc)
    rows = [{'observed_at': (now-timedelta(minutes=5*i)).isoformat(), 'average': 140-i/1000,
             'eligible_count': 100, 'cohort_hash': 'verified'} for i in reversed(range(8641))]
    changes, _ = dashboard_history(rows, now)
    assert abs(changes['30d']['difference']-8.64) < 1e-8
    rows[-10]['cohort_hash'] = 'different-stations-same-count'
    assert all(value is None for value in dashboard_history(rows, now)[0].values())
    for row in rows:
        row.pop('cohort_hash')
    assert all(value is None for value in dashboard_history(rows, now)[0].values())


def test_yesterday_comparison_uses_uk_clock_across_bst_change():
    from backend.statistics import dashboard_history
    now = datetime(2026, 3, 29, 12, tzinfo=timezone.utc)
    # Yesterday at 13:00 UK time was 13:00 UTC, only 23 elapsed hours ago.
    rows = [{'observed_at': (now-timedelta(minutes=5*i)).isoformat(), 'average': 140-i/1000,
             'eligible_count': 1, 'cohort_hash': 'one'} for i in reversed(range(277))]
    change = dashboard_history(rows, now)[0]['24h']
    assert change is not None
    assert change['from'] == datetime(2026, 3, 28, 13, tzinfo=timezone.utc).isoformat()


def test_additive_coverage_table_preserves_existing_observations(tmp_path):
    import sqlite3
    path = tmp_path/'existing.sqlite3'
    db = Database(path)
    now = datetime.now(timezone.utc).isoformat()
    with db.connect() as conn:
        conn.execute('INSERT INTO uk_observations VALUES (?,?,?,?,?,?)', ('E10',now,1,140,140,'{}'))
        conn.execute('DROP TABLE uk_coverage')
    Database(path)
    with sqlite3.connect(path) as conn:
        assert conn.execute('SELECT average FROM uk_observations').fetchone()[0] == 140
        assert conn.execute('SELECT COUNT(*) FROM uk_coverage').fetchone()[0] == 0
    station = Station(id='one',name='One',brand='Independent',address='Test',postcode='TEST',city='Test',latitude=55,longitude=-3,prices=[Price(fuel='E10',price=141,updated_at=now)])
    db.snapshot([station],(datetime.now(timezone.utc)+timedelta(seconds=1)).isoformat())
    with db.connect() as conn:
        assert conn.execute('SELECT COUNT(*) FROM uk_observations WHERE fuel=?',('E10',)).fetchone()[0] == 2
        assert conn.execute('SELECT length(cohort_hash) FROM uk_coverage WHERE fuel=?',('E10',)).fetchone()[0] == 64
