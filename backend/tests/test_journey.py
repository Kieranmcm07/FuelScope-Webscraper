from datetime import datetime, timezone
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app


def test_private_journey_index_is_complete_fuel_specific_and_cached(tmp_path):
    app = create_app(Settings(data_dir=tmp_path))
    with TestClient(app) as client:
        url = '/api/journey/stations'
        assert client.get(url).status_code == client.get(url+'?fuel=bad').status_code == 422
        assert client.post(url, json={}).status_code == 405
        for fuel in ('E10', 'E5', 'B7_STANDARD'):
            response = client.get(url, params=dict(fuel=fuel), headers={'accept-encoding': 'gzip'})
            data = response.json()
            assert response.headers['cache-control'] == 'no-store'
            assert response.headers['content-encoding'] == 'gzip'
            assert data['fuel'] == fuel
            expected = app.state.db.search(None, None, 50, fuel, 'price')
            assert len(data['stations']) == len(expected) > 80
            def records(rows):
                return sorted((s['id'], s['price'], bool(s.get('price_warning'))) for s in rows)
            assert records(data['stations']) == records(expected)
            cached = app.state.journey.cache[fuel]
            raw = client.get(url, params=dict(fuel=fuel), headers={'accept-encoding':'gzip;q=0'})
            assert raw.json() == data and 'content-encoding' not in raw.headers
            assert cached is app.state.journey.cache[fuel]
        stamp = datetime.now(timezone.utc).isoformat()
        app.state.db.set_meta('last_success', stamp)
        assert client.get(url+'?fuel=E10').json()['last_success'] == stamp
        assert len(app.state.journey.cache) == 1
