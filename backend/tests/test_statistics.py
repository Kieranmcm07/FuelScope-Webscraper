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
