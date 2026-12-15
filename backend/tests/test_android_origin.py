"""Only the explicitly configured local WebView may access the existing API."""
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app


def test_android_origin_opt_in(tmp_path):
    android = 'https://android.fuelscope.localhost'
    web = 'https://fuelscope-webscraper.pages.dev'
    with TestClient(create_app(Settings(data_dir=tmp_path, cors_origins=(web, android)))) as client:
        for origin in (web, android):
            response = client.get('/api/status', headers={'Origin': origin})
            assert response.headers['access-control-allow-origin'] == origin
            assert 'access-control-allow-credentials' not in response.headers
        for origin in ('http://android.fuelscope.localhost', 'https://localhost', android+'.example.org', 'null'):
            assert 'access-control-allow-origin' not in client.get('/api/status', headers={'Origin': origin}).headers
        headers = {'Origin': android, 'Access-Control-Request-Method': 'POST',
                   'Access-Control-Request-Headers': 'content-type'}
        assert client.options('/api/email/subscribe', headers=headers).status_code == 200
        assert client.options('/api/stations', headers=headers).status_code == 400
