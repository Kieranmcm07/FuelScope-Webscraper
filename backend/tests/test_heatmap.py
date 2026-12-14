import asyncio
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.heatmap import MAX_CELLS, MAX_GRIDS, PAGE_SIZE, PriceGrid, aggregate, tile, window
from backend.main import create_app
from backend.provider import normalize


def row(i, price, fuel='E10', **changes):
    return dict(dict(id=str(i), closed=False, latitude=54.6, longitude=-5.93, city='Belfast',
                     postcode='BT1', name='Test', brand='Test', prices=[dict(fuel=fuel, price=price)]), **changes)


def test_cells_preserve_reports_and_use_whole_snapshot():
    rows = [row(i, p) for i, p in enumerate([46.9, 130, 141, 155])]
    rows[0]['prices'][0]['price_warning'] = True
    rows[1]['prices'].append(dict(fuel='E10', price=250))
    rows.extend([row(5, 160, 'E5'), row(6, 125, closed=True), row(7, 140, longitude=0)])
    mean, count, cells, groups = aggregate(rows, 'E10', 10)
    cell = cells[tile(54.6, -5.93, 10)]
    assert count == 5 and mean == pytest.approx((46.9+130+141+155+140)/5)
    assert cell['count'] == 4 and cell['available'] == 5 and not cell['sparse']
    assert cell['average'] == pytest.approx((46.9+130+141+155)/4)
    assert cell['difference'] == pytest.approx(cell['average']-mean)
    assert (cell['low'], cell['median'], cell['high'], cell['unusual']) == (46.9, 135.5, 155, 1)
    assert cells[tile(54.6, 0, 10)]['sparse']
    assert aggregate(rows, 'E5', 10)[:2] == (160, 1)
    assert aggregate(rows, 'B7_STANDARD', 10)[:2] == (None, 0)


def test_window_is_bounded_and_never_clips_a_sample():
    for zoom in range(4, 20):
        level, xs, ys = window(48, -13, 63, 6, zoom)
        assert 6 <= level <= 15 and len(xs)*len(ys) <= MAX_CELLS
    class DB:
        revision = 'first'
        def station_snapshot(self):
            return self.revision, [row(i, 140+i%10, longitude=-5.93+i*.00001) for i in range(101)]
    db = DB()
    grid = PriceGrid(db)
    view = grid.view('E10', 54.59, -5.9301, 54.61, -5.929999, 6)
    assert len(view['cells']) == 1 and view['cells'][0]['count'] == 101
    assert grid.view('E10', 50, 0, 51, 1, 6)['cells'] == []
    cell = view['cells'][0]
    args = ('E10', view['level'], cell['x'], cell['y'], 'first')
    assert len(grid.page(*args, 0)['stations']) == PAGE_SIZE
    assert len(grid.page(*args, 90)['stations']) == 11
    cached = grid.grid('E10', view['level'])[1]
    assert grid.grid('E10', view['level'])[1] is cached
    for level in range(6, 16):
        grid.grid('E5', level)
    assert len(grid.grids) == MAX_GRIDS
    db.revision = 'next'
    assert grid.page(*args, 0) is None
    assert len(grid.grids) == 1


def test_api_retains_snapshot_after_empty_provider_batch(tmp_path, monkeypatch):
    app = create_app(Settings(data_dir=tmp_path))
    with TestClient(app) as client:
        for params in [dict(south=60, north=59), dict(west=-20), dict(west=1, east=1),
                       dict(north='nan'), dict(zoom=23), dict(fuel='DIESEL')]:
            assert client.get('/api/heatmap', params=params).status_code == 422
        for fuel in ('E10', 'E5', 'B7_STANDARD'):
            data = client.get('/api/heatmap', params=dict(fuel=fuel)).json()
            market = client.get('/api/statistics/uk?view=board').json()['fuels'][fuel]
            assert data['count'] == market['count'] == sum(c['count'] for c in data['cells'])
            assert data['average'] == market['average']
            assert 0 < len(data['cells']) <= MAX_CELLS
        cell = data['cells'][0]
        args = dict(fuel=fuel, level=data['level'], x=cell['x'], y=cell['y'], revision=data['last_success'])
        page = client.get('/api/heatmap/stations', params=args).json()
        assert page['count'] == cell['count'] and page['stations'][0]['price'] == cell['low']
        async def empty():
            return normalize([], [])
        monkeypatch.setattr(app.state.service.provider, 'fetch', empty)
        asyncio.run(app.state.service.sync())
        retained = client.get('/api/heatmap', params=dict(fuel=fuel)).json()
        assert retained['retained'] and retained['last_success'] == data['last_success']
        assert retained['cells'] == data['cells']
        app.state.db.set_meta('last_success', (datetime.now(timezone.utc)-timedelta(days=1)).isoformat())
        assert client.get('/api/heatmap').json()['stale']
        assert client.get('/api/heatmap/stations', params=args).status_code == 409
