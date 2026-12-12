import pytest
from pydantic import ValidationError
from backend.models import Price
from backend.price_quality import flag_prices, historical_warning
from backend.database import distance_miles


def test_national_and_local_distributions():
    def row(price, lat=55, fuel='E10'):
        return dict(closed=False, latitude=lat, longitude=-3, prices=[dict(fuel=fuel, price=price)])
    rows = [row(145+i%5) for i in range(60)]
    rows += [row(46.9), row(260), row(129), row(100, 50), row(46.9, fuel='E5')]
    rows += [row(102, 50) for _ in range(6)]
    flag_prices(rows, distance_miles)
    assert [s['prices'][0]['price'] for s in rows if s['prices'][0].get('price_warning')] == [46.9, 260]
    assert historical_warning(dict(average=145, lowest=46.9, eligible_count=500))
    assert not historical_warning(dict(average=145, lowest=125, eligible_count=500))
    assert not historical_warning(dict(average=145, lowest=46.9, eligible_count=2))


@pytest.mark.parametrize('value', [0, -2, float('nan'), float('inf'), 'unknown'])
def test_invalid_prices_still_rejected(value):
    with pytest.raises(ValidationError):
        Price(price=value, fuel='E10', updated_at='2026-01-01T00:00:00Z')


def test_warning_reaches_search_and_statistics_without_rewriting_history(tmp_path):
    from backend.database import Database
    from backend.models import Station, utcnow
    from backend.statistics import UKStatistics
    db = Database(tmp_path/'quality.sqlite3')
    now = utcnow()
    stations = [Station(id=str(i), name='Test', brand='Test', city='Town', address='Road',
                        postcode='AB1', latitude=55, longitude=-3,
                        prices=[Price(price=145 if i else 46.9, fuel='E10', updated_at=now)])
                for i in range(31)]
    db.snapshot(stations, now)
    found = db.search(55, -3, 5, 'E10', 'price')
    assert found[0]['price_warning'] and found[0]['prices'][0]['price_warning']
    stats = UKStatistics(db).get()['fuels']['E10']
    assert stats['count'] == 31 and stats['flagged_count'] == 1
    assert stats['average'] == pytest.approx((145*30+46.9)/31)
    assert stats['low']['price'] == 46.9 and stats['low']['price_warning']
    with db.connect() as conn:
        assert 'price_warning' not in conn.execute("SELECT payload FROM stations WHERE id='0'").fetchone()[0]
    assert db.history('0', 'E10', 7)[0]['price'] == 46.9
