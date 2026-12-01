from fastapi.testclient import TestClient
from backend.config import Settings
from backend.main import create_app


def test_nationwide_browse_and_location_free_saved(tmp_path):
    with TestClient(create_app(Settings(data_dir=tmp_path))) as client:
        result=client.get('/api/browse').json()
        assert result['count'] > 80
        assert len(result['clusters']) <= 180
        assert sum(c['count'] for c in result['clusters']) == result['count']
        assert result['listing_limited'] and len(result['stations']) == 80
        assert all(s['distance'] is None for s in result['stations'])
        station=result['stations'][0]
        saved=client.get('/api/stations',params={'ids':station['id'],'sort':'distance'}).json()
        assert saved['count']==1 and saved['stations'][0]['distance'] is None
        assert client.get('/api/stations?ids=').json()['count']==0
        assert client.get('/api/stations?lat=55').status_code==422
        assert client.get('/api/browse?south=60&north=50').status_code==422
        assert client.get('/api/browse?west=10').status_code==422


def test_viewport_filters_and_high_zoom_members(tmp_path):
    with TestClient(create_app(Settings(data_dir=tmp_path))) as client:
        result=client.get('/api/browse',params={'south':53,'north':54,'west':-3,'east':-1,'zoom':19,'fuel':'E5'}).json()
        assert result['count']>0
        assert all(s['fuel']=='E5' and 53<=s['latitude']<=54 for s in result['stations'])
        assert all(c['members'] for c in result['clusters'])
