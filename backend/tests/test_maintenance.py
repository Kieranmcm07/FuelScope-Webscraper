import asyncio
import datetime as dt
import importlib.util
import json
from pathlib import Path
import sqlite3
import sys
import time
from contextlib import closing

import httpx
import pytest

from backend.config import Settings
from backend.database import Database
from backend.email_alerts import EmailAlerts, EmailSettings
from backend.housekeeping import housekeeping, DAY, BATCH
from backend.service import SyncService

ROOT = Path(__file__).parents[2]
spec = importlib.util.spec_from_file_location('maintenance_update', ROOT/'scripts/update_oracle.py')
update = importlib.util.module_from_spec(spec)
spec.loader.exec_module(update)


def test_housekeeping_bounded_idempotent_and_preserves_history_consent(tmp_path):
    db = Database(tmp_path/'test.sqlite3')
    EmailAlerts(db, EmailSettings(), None)
    now = time.time()
    old = dt.datetime.fromtimestamp(now-40*DAY, dt.timezone.utc).isoformat()
    with db.connect() as c:
        c.executemany('INSERT INTO geocache VALUES (?,?,?)', [(str(i), '{}', now-31*DAY) for i in range(BATCH+5)])
        c.execute('INSERT INTO geocache VALUES (?,?,?)', ('recent', '{}', now))
        c.execute("INSERT INTO sync_runs(started_at,outcome) VALUES (?,'success')", (old,))
        c.execute("INSERT INTO history VALUES ('station','E10',140,?,?)", (old, old))
        c.execute("INSERT INTO email_rules(id,email,rule,created,verified,consent_version) VALUES ('active','test@example.org','{}',?,?,'test')", (now-100*DAY, now-90*DAY))
        c.execute("INSERT INTO email_rules(id,email,rule,created,consent_version) VALUES ('expired','other@example.org','{}',?,'test')", (now-3*DAY,))
        c.execute("INSERT INTO email_observations VALUES ('active',?,140,1)", (now-30*DAY,))
        c.execute("INSERT INTO email_observations VALUES ('active',?,140,1)", (now-36*DAY,))
        c.execute("INSERT INTO email_rates VALUES ('delivery',?)", (now,))
    housekeeping(db.path, now=now)
    with db.connect() as c:
        assert c.execute('SELECT count(*) FROM geocache').fetchone()[0] == 6
        assert c.execute('SELECT count(*) FROM history').fetchone()[0] == 1
        assert c.execute('SELECT id FROM email_rules').fetchone()[0] == 'active'
        assert c.execute('SELECT count(*) FROM email_observations').fetchone()[0] == 1
        assert c.execute('SELECT count(*) FROM email_rates').fetchone()[0] == 1
        assert c.execute('SELECT count(*) FROM sync_runs').fetchone()[0] == 0
    housekeeping(db.path, now=now)
    assert housekeeping(db.path, now=now) == 0


def test_housekeeping_locked_writer_retains_records(tmp_path):
    db = Database(tmp_path/'test.sqlite3')
    with db.connect() as c:
        c.execute("INSERT INTO geocache VALUES ('old','{}',0)")
    with db.connect() as c:
        c.execute('BEGIN IMMEDIATE')
        with pytest.raises(sqlite3.OperationalError):
            housekeeping(db.path)
    with db.connect() as c:
        assert c.execute('SELECT count(*) FROM geocache').fetchone()[0] == 1


def test_readiness_separates_retained_fresh_collector_and_failure():
    started = dt.datetime(2026, 12, 7, tzinfo=dt.timezone.utc)
    status = {'mode':'live', 'database_available':True, 'collector_active':True, 'station_count':3,
              'last_success':(started-dt.timedelta(minutes=1)).isoformat()}
    assert update.readiness(status, started) == 'retained'
    assert update.readiness({**status,'last_success':started.isoformat()}, started) == 'verified'
    assert update.readiness({**status,'collector_active':False}, started) == 'no_collector'
    assert update.readiness({**status,'station_count':0}, started) == 'no_snapshot'
    assert update.readiness({**status,'database_available':False}, started) == 'failed'


@pytest.mark.parametrize('collector,expected', [(True,'retained'),(False,None)])
def test_bounded_health_outage_does_not_rollback_cached_service(monkeypatch, collector, expected):
    monkeypatch.setattr(update,'inspect',lambda n:{'State':{'StartedAt':'2026-12-07T00:00:00Z'}})
    status={'mode':'live','database_available':True,'collector_active':collector,'last_success':'2026-12-06T23:59:00Z','station_count':5}
    monkeypatch.setattr(update,'docker',lambda *a,**k:json.dumps(status))
    ticks=iter([0,0,700]);monkeypatch.setattr(update.time,'monotonic',lambda:next(ticks))
    monkeypatch.setattr(update.time,'sleep',lambda n:None)
    if expected:
        assert update.health('fuelscope',8000) == expected
    else:
        with pytest.raises(RuntimeError,match='readiness failed'):
            update.health('fuelscope',8000)


def recovery_fixture(tmp_path, monkeypatch):
    monkeypatch.setattr(update,'ROOT',tmp_path)
    containers={'fuelscope':{'Id':'active','Image':'sha256:current','State':{'Running':True},'Config':{'Image':'fuelscope:current'}}}
    calls=[]
    for day in range(1,11):
        stamp=f'202601{day:02}T000000Z';name='fuelscope-rollback-'+stamp
        path=tmp_path/'backups'/stamp;path.mkdir(parents=True)
        with closing(sqlite3.connect(path/'live.sqlite3')) as c:
            c.execute('CREATE TABLE stations(id TEXT)');c.execute("INSERT INTO stations VALUES ('sample')");c.commit()
        (path/'deployment.json').write_text(json.dumps({'container':'fuelscope','healthy':True,'rollback':name,'image':'fuelscope:release-'+stamp}))
        containers[name]={'Id':name,'Image':'sha256:'+stamp,'State':{'Running':False},'Config':{'Image':'fuelscope:release-'+stamp},'HostConfig':{'RestartPolicy':{'Name':'no'}},'Mounts':[{'Name':'fuelscope-data'}]}
    monkeypatch.setattr(update,'inspect',lambda n:containers[n])
    def docker(*args,**kwargs):
        calls.append(args)
        if args[0]=='ps':return '\n'.join(n+'\t'+c['Config']['Image'] for n,c in containers.items())
        if args[0]=='inspect':return '\n'.join('[]' for _ in containers)
        if args[0]=='rm':del containers[args[1]]
        return ''
    monkeypatch.setattr(update,'docker',docker)
    return containers,calls


def test_recovery_retention_dry_run_and_three_verified_points(tmp_path, monkeypatch):
    containers,calls=recovery_fixture(tmp_path,monkeypatch)
    now=dt.datetime(2026,12,7,tzinfo=dt.timezone.utc)
    planned=update.retain_recovery_points(report_only=True,now=now)
    assert len(planned)==7 and len(containers)==11
    assert not any(c[0]=='rm' or c[:2]==('image','rm') for c in calls)
    assert len(list((tmp_path/'backups').iterdir()))==10
    assert update.retain_recovery_points(report_only=False,now=now)==planned
    assert len(containers)==4 and 'fuelscope' in containers
    assert len(list((tmp_path/'backups').iterdir()))==7
    assert all('-v' not in c and '--force' not in c and 'prune' not in c for c in calls)


def test_corrupt_recovery_points_fail_closed(tmp_path,monkeypatch):
    containers,calls=recovery_fixture(tmp_path,monkeypatch)
    for path in list((tmp_path/'backups').glob('*/live.sqlite3'))[:8]:path.write_bytes(b'corrupt')
    assert update.retain_recovery_points(report_only=False)==[]
    assert len(containers)==11
    assert not any(c[0]=='rm' for c in calls)


def test_shutdown_does_not_add_false_failure(tmp_path):
    async def run():
        db=Database(tmp_path/'test.sqlite3')
        async with httpx.AsyncClient() as client:
            service=SyncService(db,Settings(data_dir=tmp_path),client)
            service.stopping=True
            async def cancelled():raise asyncio.CancelledError()
            service.provider.fetch=cancelled
            with pytest.raises(asyncio.CancelledError):await service.sync()
            assert service.failures==0 and service.error is None
            with db.connect() as c:assert c.execute('SELECT outcome FROM sync_runs').fetchone()[0]=='shutdown'
    asyncio.run(run())


def test_export_rejects_sensitive_paths_and_populated_examples():
    sys.path.insert(0,str(ROOT/'scripts'))
    try:
        from export_project import safe_path
        from security_check import suspicious
        for path in ('android/signing/release.txt','signing-password.txt','release_pass.txt',
                     'signing/identity','signingPassword','local/device.cer','auth.p8',
                     'notes.tmp','android/.cxx/temp.c','frontend/.android/secret','release.jks','android/KeyStore.properties','key.properties','a.keystore.old','signing.properties','android/FuelScope.p12','temp.apk','frontend/dist-android/a.js','auth.json','my-car.gpx','fuelscope-personal-2026-01-01.json','.npmrc','private/key','user.ppk','trip.csv','session.har','tmp/foo.py','../a','C:/x','cache.db3','.env','backend/.env.production','key.pem','data/live.sqlite3-wal','backups/a/deployment.json','frontend/node_modules/x.js','id_ed25519','oauth-response.json'):
            assert not safe_path(path)
        assert safe_path('.env.example') and safe_path('frontend/src/App.tsx')
        assert suspicious(b'\xfe\xed\xfe\xed')
        assert suspicious(b'\x30\x82\x00\x25\x02\x01\x03\x30\x20\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x07\x01')
        assert suspicious(b'storePassword=fixture')
        assert suspicious(b'ANDROID_SIGNING_PASSWORD=fixture')
        assert suspicious(b'release-pass=fixture')
        assert suspicious(b'RELEASE_KEY_PASSWORD=fixture')
        assert not suspicious(b'FUEL_FINDER_CLIENT_SECRET=\nREFRESH_SECONDS=300')
        assert suspicious(b'FUEL_FINDER_CLIENT_SECRET=sentinel-test-only')
        assert suspicious(b'export SMTP_PASSWORD=fixture')
        assert suspicious(b'  "refresh_token": "fixture"')
        assert suspicious(b'-----BEGIN '+b'PRIVATE KEY-----')
    finally:
        sys.path.pop(0)


def test_actual_export_excludes_private_files_and_refuses_overwrite(tmp_path,monkeypatch):
    sys.path.insert(0,str(ROOT/'scripts'))
    try:
        import export_project as export
        import zipfile
        (tmp_path/'README.md').write_text('Public source')
        (tmp_path/'.env').write_text('PRIVATE_TEST_FIXTURE=not-a-real-secret')
        (tmp_path/'.env.example').write_text('FUEL_FINDER_CLIENT_SECRET=\n')
        monkeypatch.setattr(export,'ROOT',tmp_path)
        monkeypatch.setattr(export.subprocess,'check_output',lambda *a,**k:b'README.md\0.env\0.env.example\0token.json\0auth.ppk\0refuels.csv\0user.gpx\0secret.sqlite3\0')
        for item in ('token.json','auth.ppk','refuels.csv','user.gpx','secret.sqlite3'):
            (tmp_path/item).write_text('not for export')
        destination=tmp_path/'source.zip';export.export(destination)
        with zipfile.ZipFile(destination) as z:assert set(z.namelist())=={'README.md','.env.example'}
        with pytest.raises(FileExistsError):export.export(destination)
    finally:
        sys.path.pop(0)


def test_recent_and_running_rollback_containers_are_protected(tmp_path,monkeypatch):
    containers,calls=recovery_fixture(tmp_path,monkeypatch)
    assert update.retain_recovery_points(report_only=False,now=dt.datetime(2026,1,20,tzinfo=dt.timezone.utc))==[]
    running='fuelscope-rollback-20260101T000000Z';containers[running]['State']['Running']=True
    update.retain_recovery_points(report_only=False,now=dt.datetime(2026,12,7,tzinfo=dt.timezone.utc))
    assert running in containers and 'fuelscope' in containers
    assert not any(c==('rm',running) or c==('rm','fuelscope') for c in calls)


def test_failed_local_cycle_keeps_worker_alive(tmp_path,monkeypatch):
    async def run():
        db=Database(tmp_path/'test.sqlite3');attempts=[];delays=[]
        async with httpx.AsyncClient() as client:
            service=SyncService(db,Settings(data_dir=tmp_path),client)
            async def cycle():
                attempts.append(1)
                if len(attempts)==1:raise sqlite3.OperationalError('test-local-failure')
                service.stopping=True
                return 300
            async def sleep(delay):delays.append(delay)
            monkeypatch.setattr(service,'sync',cycle)
            monkeypatch.setattr('backend.service.asyncio.sleep',sleep)
            await service.run()
            assert len(attempts)==2 and len(delays)==2 and all(299 < d <= 300 for d in delays) and not service.worker_active
    asyncio.run(run())


def test_rollback_rejects_unowned_manifest_before_docker(tmp_path,monkeypatch):
    monkeypatch.setattr(update,'ROOT',tmp_path)
    record=tmp_path/'manifest.json';record.write_text('{}')
    monkeypatch.setattr(update,'docker',lambda *a,**k:pytest.fail('Must not touch Docker'))
    with pytest.raises(RuntimeError,match='local backups'):update.rollback(record)


def test_tls_checker_does_not_accept_insecure_urls():
    spec=importlib.util.spec_from_file_location('server_health',ROOT/'scripts/server_health.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    for url in ('http://example.org','https://user:password@example.org','https://example.org?token=private'):
        with pytest.raises(ValueError):module.certificate_days(url)


def test_retention_preserves_image_shared_with_active_container(tmp_path,monkeypatch):
    containers,calls=recovery_fixture(tmp_path,monkeypatch)
    old='fuelscope-rollback-20260101T000000Z'
    containers['fuelscope']['Image']=containers[old]['Image']
    update.retain_recovery_points(report_only=False,now=dt.datetime(2026,12,7,tzinfo=dt.timezone.utc))
    assert not any(c[:3]==('image','rm','fuelscope:release-20260101T000000Z') for c in calls)
    assert containers['fuelscope']['State']['Running']


def test_health_report_filters_private_fields_and_never_changes_docker(tmp_path,monkeypatch,capsys):
    from types import SimpleNamespace
    spec=importlib.util.spec_from_file_location('health_report',ROOT/'scripts/server_health.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    monkeypatch.setattr(module,'ROOT',tmp_path)
    monkeypatch.setattr(module.shutil,'disk_usage',lambda p:SimpleNamespace(free=8*1024**3,used=2*1024**3,total=10*1024**3))
    monkeypatch.setattr(module,'certificate_days',lambda url:60)
    calls=[]
    def docker(*args):
        calls.append(args)
        assert args[0] in ('inspect','exec')
        if args[0]=='inspect':
            if args[2]=='{{json .State}}':return json.dumps({'Running':True,'Status':'running','Error':'private-sentinel'})
            if args[2]=='{{.HostConfig.RestartPolicy.Name}}':return 'unless-stopped'
            return '{"8000/tcp":[]}'
        compile(args[-1],'<health helper>','exec')
        if 'urllib.request' in args[-1]:
            return json.dumps({'mode':'live','collector_active':True,'database_available':True,'station_count':1,'last_success':'2026-12-07T00:00:00Z','stale':False,'error':'private-sentinel','recent_failures':0})
        return '{"database_mib":1,"email_queue_counts":[["accepted",1]]}'
    monkeypatch.setattr(module,'docker',docker)
    assert module.report('https://example.org')==0
    output=capsys.readouterr().out
    assert 'private-sentinel' not in output and 'database_mib' in output
    assert len(calls)==5


def test_protect_last_full_release_after_quick_updates(tmp_path,monkeypatch):
    containers,calls=recovery_fixture(tmp_path,monkeypatch)
    path=tmp_path/'backups'/'20260102T000000Z'/'deployment.json'
    data=json.loads(path.read_text())
    data['verification']='verified'
    path.write_text(json.dumps(data))
    # Model the previous build being held by the next deployment's rollback.
    next_old='fuelscope-rollback-20260103T000000Z'
    containers[next_old]['Config']['Image']=data['image']
    removed=update.retain_recovery_points(now=dt.datetime(2026,5,1,tzinfo=dt.timezone.utc))
    assert removed and data['rollback'] not in removed and next_old not in removed
    assert not any(c[0]=='rm' for c in calls)
