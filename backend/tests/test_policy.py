import asyncio
import json
import logging
from dataclasses import replace
from datetime import datetime, timedelta, timezone

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.database import Database
from backend.main import create_app
from backend.models import Price, Station
from backend.provider import FuelFinder, ProviderError, RateLimited, normalize, retry_after
from backend.service import SyncService, cycle_delay
from backend.worker_lock import WorkerLock


def sample(sid='one', brand='Independent', price=139.9, **kwargs):
    return Station(id=sid, name=sid, brand=brand, address='Road', postcode='M1', city='Manchester',
                   latitude=53.48, longitude=-2.24,
                   prices=[Price(fuel='E10', price=price, updated_at='2026-01-01T12:00:00.000Z')], **kwargs)


@pytest.mark.parametrize('interval', [0, -300, 1.5, True])
def test_interval_validation(interval):
    with pytest.raises(ValueError): Settings(refresh_seconds=interval)


def test_legacy_config_is_capped_without_rewriting_env(tmp_path, monkeypatch):
    import backend.config as config
    env = tmp_path/'.env'
    env.write_text('FUEL_MODE=live\nFUEL_FINDER_CLIENT_ID=sentinel-id\nFUEL_FINDER_CLIENT_SECRET=sentinel-secret\nREFRESH_SECONDS=1800\n')
    before = env.read_bytes()
    monkeypatch.setattr(config, 'ROOT', tmp_path)
    for key in ['FUEL_MODE','FUEL_FINDER_CLIENT_ID','FUEL_FINDER_CLIENT_SECRET','REFRESH_SECONDS','FUEL_FINDER_BASE_URL']:
        monkeypatch.delenv(key, raising=False)
    settings = Settings.from_env()
    assert settings.refresh_seconds == 300 and settings.configuration_notice
    assert env.read_bytes() == before
    assert 'sentinel-id' not in repr(settings) and 'sentinel-secret' not in repr(settings)


def test_credentials_only_go_to_official_host():
    with pytest.raises(ValueError): Settings(base_url='https://attacker.example')
    with pytest.raises(ValueError): Settings(base_url='https://www.fuel-finder.service.gov.uk.attacker.example')


def test_start_to_start_schedule_over_a_day_and_backoff():
    clock = 0
    starts = []
    for duration in [41, 100, 250, 12] * 72:
        starts.append(clock)
        clock += duration + cycle_delay(300, duration)
    assert clock == 86400
    assert all(b-a == 300 for a,b in zip(starts, starts[1:]))
    assert cycle_delay(300, 350) == 0  # Never overlap to catch up.
    assert [cycle_delay(300, 20, failures=n) for n in range(1,6)] == [60,120,240,480,900]
    assert cycle_delay(300, 10, failures=3, retry_seconds=7200) == 7200
    assert retry_after('NaN') == retry_after('Infinity') == 300


def test_throttle_persists_across_restart_and_recovers(tmp_path):
    settings = Settings(data_dir=tmp_path, mode='live')
    db = Database(tmp_path/'live.sqlite3')
    db.snapshot([sample()])
    initial = db.meta('last_success')
    async def run():
        async with httpx.AsyncClient() as client:
            first = SyncService(db, settings, client)
            async def failed(): raise RateLimited(7200)
            first.provider.fetch = failed
            assert await first.sync() == 7200
            assert db.meta('last_success') == initial
            second = SyncService(db, settings, client)
            called = False
            async def forbidden():
                nonlocal called
                called = True
                return [sample()]
            second.provider.fetch = forbidden
            task = asyncio.create_task(second.run())
            await asyncio.sleep(0.03)
            assert not called
            assert second.status()['next_refresh'] == first.status()['next_refresh']
            task.cancel()
            with pytest.raises(asyncio.CancelledError): await task
            # Simulate the scheduled time having arrived; normal cadence resumes.
            second.failures = 1
            delay = await second.sync()
            assert called and 295 < delay <= 300
            assert not second.error and second.failures == 0
    asyncio.run(run())


def test_outage_recovery_logs_and_sanitizes_exceptions(tmp_path, caplog):
    db = Database(tmp_path/'live.sqlite3')
    db.snapshot([sample()])
    async def run():
        async with httpx.AsyncClient() as client:
            service = SyncService(db, Settings(data_dir=tmp_path), client)
            async def fail(): raise RuntimeError('SENSITIVE-FAKE-TOKEN')
            service.provider.fetch = fail
            with caplog.at_level(logging.INFO, logger='fuelscope.sync'):
                assert await service.sync() == 60
            assert 'SENSITIVE-FAKE-TOKEN' not in json.dumps(service.status()) + caplog.text
            async def success(): return [sample(price=133.9)]
            service.provider.fetch = success
            assert 295 < await service.sync() <= 300
            assert service.status()['error'] is None
    asyncio.run(run())
    with db.connect() as conn:
        runs = conn.execute('SELECT outcome FROM sync_runs ORDER BY id').fetchall()
        assert [r[0] for r in runs] == ['validation_error','success']
    assert db.stations()[0]['prices'][0]['price'] == 133.9


def test_no_overlapping_synchronizations_or_requests(tmp_path):
    async def run():
        active, high, count = 0, 0, 0
        async def handler(request):
            nonlocal active, high, count
            active += 1; count += 1; high = max(high, active)
            await asyncio.sleep(0.01)
            active -= 1
            return httpx.Response(200, json={})
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            provider = FuelFinder(Settings(data_dir=tmp_path), client)
            await asyncio.gather(provider.request('GET','/api/v1/pfs'), provider.request('GET','/api/v1/pfs'))
            assert high == 1 and count == 2
            service = SyncService(Database(tmp_path/'sync.sqlite3'), Settings(data_dir=tmp_path), client)
            calls = 0
            async def fetch():
                nonlocal calls
                calls += 1
                await asyncio.sleep(0.03)
                return [sample()]
            service.provider.fetch = fetch
            results = await asyncio.gather(service.sync(), service.sync())
            assert calls == 1 and sum(r is None for r in results) == 1
    asyncio.run(run())


def test_worker_lock_elects_one_collector(tmp_path):
    first, second = WorkerLock(tmp_path/'collector.lock'), WorkerLock(tmp_path/'collector.lock')
    try:
        assert first.acquire()
        assert not second.acquire()
        first.release()
        assert second.acquire()
    finally:
        first.release(); second.release()


def test_unbiased_scope_and_old_prices_are_retained(tmp_path):
    settings = Settings(data_dir=tmp_path, mode='live', sync_enabled=False)
    db = Database(tmp_path/'live.sqlite3')
    cheap = sample('cheap-independent', 'Independent', 125.9)
    brand = sample('branded', 'Big brand', 139.9)
    closed = sample('closed', price=110.9, closed=True, temporary_closure=True)
    missing = sample('missing').model_copy(update={'prices': []})
    db.snapshot([brand, closed, missing, cheap])
    with TestClient(create_app(settings)) as c:
        assert c.get('/api/stations').status_code == 422  # No invented location.
        result = c.get('/api/stations?lat=53.48&lon=-2.24').json()
        assert [s['id'] for s in result['stations']] == ['cheap-independent','branded']
        assert result['scope'] == {'in_area':4,'excluded_closed':1,'excluded_without_price':1,'older_price_count':2}
        assert result['cheapest']['id'] == cheap.id
        assert result['average'] == 132.9
        assert result['discrepancy_url'].endswith('/motorist/price-report')
        assert 'Open Government Licence' in result['attribution']
        assert c.get('/api/stations?lat=51.5&lon=-0.1&ids=cheap-independent').json()['count'] == 1


def test_upstream_timestamps_and_metadata_preserved(tmp_path):
    original = '2026-02-17T16:03:04.938Z'
    effective = '2026-02-17T16:00:00.000Z'
    retrieved = '2026-11-29T10:30:00+00:00'
    raw = {'node_id':'one','trading_name':'Test','brand_name':'Independent',
           'location':{'latitude':53.48,'longitude':-2.24},'temporary_closure':True,
           'permanent_closure':False,'_retrieved_at':retrieved}
    prices = {'node_id':'one','_retrieved_at':retrieved,'fuel_prices':[{
        'fuel_type':'E10','price':135.9,'price_last_updated':original,'price_change_effective_timestamp':effective}]}
    db = Database(tmp_path/'test.sqlite3')
    db.snapshot(normalize([raw],[prices]))
    s = db.stations()[0]; p = s['prices'][0]
    assert p['updated_at'] == original and p['effective_at'] == effective and p['retrieved_at'] == retrieved
    assert s['temporary_closure'] and s['metadata_retrieved_at'] == retrieved


def test_stale_status_and_legitimate_coverage_change(tmp_path):
    db = Database(tmp_path/'live.sqlite3')
    old = (datetime.now(timezone.utc)-timedelta(minutes=11)).isoformat()
    db.snapshot([sample(str(i)) for i in range(10)], old)
    async def run():
        async with httpx.AsyncClient() as client:
            service = SyncService(db, Settings(data_dir=tmp_path, mode='live'), client)
            assert service.status()['stale']
            async def reduced(): return [sample('remaining')]
            service.provider.fetch = reduced
            await service.sync()
            assert not service.status()['stale'] and service.status()['warning']
            assert len(db.stations()) == 1
    asyncio.run(run())


def test_credential_fields_never_in_public_status(tmp_path):
    settings = Settings(data_dir=tmp_path,mode='live',client_id='sentinel-client',client_secret='sentinel-secret',sync_enabled=False)
    with TestClient(create_app(settings)) as c:
        text = c.get('/api/status').text + c.get('/api/stations?lat=53.48&lon=-2.24').text
    assert 'sentinel-client' not in text and 'sentinel-secret' not in text and 'access_token' not in text


def test_temporary_503_retries_without_parallel_calls(tmp_path, monkeypatch):
    import backend.provider as module
    delays, attempts = [], []
    async def sleep(seconds): delays.append(seconds)
    monkeypatch.setattr(module.asyncio,'sleep',sleep)
    def handler(request):
        attempts.append(1)
        return httpx.Response(503 if len(attempts)<3 else 200, json={})
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            assert (await FuelFinder(Settings(data_dir=tmp_path),client).request('GET','/api/v1/pfs')).status_code == 200
    asyncio.run(run())
    assert len(attempts) == 3 and 2 in delays and 4 in delays


def test_collection_status_grace_and_abandoned_shared_refresh(tmp_path):
    db=Database(tmp_path/'live.sqlite3');now=datetime.now(timezone.utc)
    db.snapshot([sample()],(now-timedelta(seconds=620)).isoformat())
    db.set_meta('sync_state',json.dumps({'refreshing':True,'last_attempt':(now-timedelta(seconds=20)).isoformat(),'failures':0}))
    async def check():
        async with httpx.AsyncClient() as client:
            service=SyncService(db,Settings(mode='live',data_dir=tmp_path),client)
            current=service.status();assert not current['stale'] and current['collection_state']=='collecting'
            db.set_meta('last_success',(now-timedelta(seconds=700)).isoformat())
            db.set_meta('sync_state',json.dumps({'refreshing':True,'last_attempt':(now-timedelta(hours=1)).isoformat()}))
            delayed=service.status();assert delayed['stale'] and not delayed['refreshing'] and delayed['collection_state']=='delayed'
    asyncio.run(check())


def test_search_box_matches_full_distance_scan_including_northern_boundary(tmp_path,monkeypatch):
    import backend.database as mod
    db=Database(tmp_path/'test.db')
    stations=[dict(id=str(n),latitude=lat,longitude=lon,prices=[dict(fuel='E10',price=142,updated_at='2026-01-01T12:00:00Z')],closed=False)
              for n,(lat,lon) in enumerate((lat/10,lon/10) for lat in range(490,611,2) for lon in range(-90,31,3))]
    monkeypatch.setattr(db,'stations',lambda:stations)
    original=mod.distance_miles
    calls=[]
    monkeypatch.setattr(mod,'distance_miles',lambda *a:calls.append(a) or original(*a))
    for lat,lon in [(61,0),(49,-2),(55.86,-4.25),(54.6,-5.93)]:
        for radius in (1,5,50):
            calls.clear()
            expected={s['id'] for s in stations if original(lat,lon,s['latitude'],s['longitude'])<=radius}
            assert {s['id'] for s in db.search(lat,lon,radius,'E10','price')}==expected
            assert len(calls)<len(stations)//10
    assert db.search(61,0,1,'E10','price',ids={'0'})[0]['distance']>1


def test_empty_publication_preserves_status_history_and_cached_prices(tmp_path):
    db=Database(tmp_path/'test.db')
    db.snapshot([sample()])
    before=db.collection_status()
    rows=db.stations()
    with pytest.raises(ValueError):db.snapshot([])
    assert db.collection_status()==before and db.stations() is rows and before[2]==1
    with db.connect() as c:assert c.execute('SELECT count(*) FROM history').fetchone()[0]==1


def test_local_setup_failure_clears_refresh_state(tmp_path,monkeypatch):
    db=Database(tmp_path/'status.db')
    service=SyncService(db,Settings(data_dir=tmp_path),None)
    monkeypatch.setattr(db,'start_run',lambda *_:(_ for _ in ()).throw(OSError('test')))
    with pytest.raises(OSError):asyncio.run(service.sync())
    assert not service.refreshing and not service.status()['refreshing']
    assert service.status()['recent_failures']==1
