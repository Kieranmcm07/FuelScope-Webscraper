import pytest
from fastapi.testclient import TestClient
from backend.config import Settings
from backend.main import create_app


def test_explicit_cors_and_uncached_api(tmp_path):
    settings = Settings(data_dir=tmp_path, cors_origins=('https://fuelscope.example',))
    with TestClient(create_app(settings)) as client:
        response = client.get('/api/status', headers={'Origin': 'https://fuelscope.example'})
        assert response.headers['access-control-allow-origin'] == 'https://fuelscope.example'
        assert 'access-control-allow-credentials' not in response.headers
        assert response.headers['cache-control'] == 'no-store'
        assert 'access-control-allow-origin' not in client.get('/api/status', headers={'Origin': 'https://attacker.example'}).headers
        assert client.options('/api/status', headers={'Origin':'https://fuelscope.example', 'Access-Control-Request-Method':'POST'}).status_code == 400


@pytest.mark.parametrize('origin', ['*', 'https://*.pages.dev', 'http://public.example', 'https://user:pass@example.com', 'https://example.com/path'])
def test_invalid_production_origins_rejected(origin):
    with pytest.raises(ValueError, match='CORS'):
        Settings(cors_origins=(origin,))


def test_default_same_origin_and_local_development(tmp_path):
    assert Settings().cors_origins == ()
    assert Settings(cors_origins=('http://127.0.0.1:5173',)).cors_origins
    with TestClient(create_app(Settings(data_dir=tmp_path))) as client:
        assert 'access-control-allow-origin' not in client.get('/api/status', headers={'Origin':'https://other.example'}).headers
