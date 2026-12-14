import importlib.util
from pathlib import Path
import pytest
import datetime
import json

spec=importlib.util.spec_from_file_location('oracle_update',Path(__file__).parents[2]/'scripts/update_oracle.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

@pytest.mark.parametrize('failure', [RuntimeError('Failed test health'), KeyboardInterrupt()])
def test_update_stops_collector_before_new_container_and_rolls_back_on_failed_health(tmp_path,monkeypatch,failure):
    original={'State':{'Running':True},'Config':{'Env':['DATA_DIR=/data'],'Cmd':['python','-m','uvicorn','backend.main:app']},'Mounts':[{'Name':'fuelscope-data','Destination':'/data','Type':'volume','RW':True}],'HostConfig':{'NetworkMode':'bridge','PortBindings':{'8000/tcp':[{'HostIp':'127.0.0.1','HostPort':'8000'}]},'RestartPolicy':{'Name':'unless-stopped'}}}
    original.update(Id='first',Name='/fuelscope')
    original['Config']['Env'].append('FUEL_MODE=live')
    original['Mounts'][0]['Source']=str(tmp_path)
    (tmp_path/'live.sqlite3').write_bytes(b'SQLite format 3\0')
    calls=[]
    monkeypatch.setattr(module,'ROOT',tmp_path)
    monkeypatch.setattr(module,'verify_backup',lambda directory:True)
    monkeypatch.setattr(module,'inspect',lambda name:original)
    def mock_docker(*args,**kwargs):
        calls.append(args)
        if args[0]=='volume':return str(tmp_path)
        if args[0]=='cp':(Path(args[-1])/'live.sqlite3').write_bytes(b'backup')
        return ''
    monkeypatch.setattr(module,'docker',mock_docker)
    monkeypatch.setattr(module,'health',lambda *args:(_ for _ in ()).throw(failure))
    with pytest.raises(RuntimeError,match='previous container restarted'):module.update()
    commands=[c[0] for c in calls]
    assert commands.index('build')<commands.index('stop')<commands.index('create')<commands.index('start')
    assert calls[-1]==('start','fuelscope')
    assert not any('volume' in c and 'rm' in c for c in calls)
    create=next(c for c in calls if c[0]=='create')
    assert 'DATA_DIR=/data' in create and 'FUEL_MODE=live' in create
    assert next(c for c in calls if c[0]=='exec')[4].find('original.backup(copy)')>=0


def archives(tmp_path, monkeypatch, retained=(), mounted=()):
    monkeypatch.setattr(module, 'ROOT', tmp_path)
    names = [('fuelscope', 'fuelscope:current'), *retained]
    def docker(*args, **kwargs):
        if args[0] == 'ps':
            return '\n'.join(name+'\t'+image for name, image in names)
        assert args[:3] == ('inspect', '--format', '{{json .Mounts}}')
        return '\n'.join(json.dumps([{'Source': str(p)} for p in mounted]) for _ in names)
    monkeypatch.setattr(module, 'docker', docker)
    result = []
    for day in range(1, 11):
        stamp = f'202601{day:02}T000000Z'
        path = tmp_path/'backups'/stamp
        path.mkdir(parents=True)
        (path/'prices.sqlite3').write_bytes(b'test archive, not a live database')
        (path/'deployment.json').write_text(json.dumps({'healthy':True, 'container':'fuelscope', 'rollback':'fuelscope-rollback-'+stamp, 'image':'fuelscope:release-'+stamp}))
        result.append(path)
    return result


NOW = datetime.datetime(2026, 12, 4, tzinfo=datetime.timezone.utc)


@pytest.mark.parametrize('running', [False, True])
def test_recovery_stop_failure_checks_actual_state(monkeypatch,running):
    import subprocess
    calls=[]
    def docker(*args,**kwargs):
        calls.append(args)
        if args[0]=='ps':return ''
        if args[0]=='stop':raise subprocess.CalledProcessError(1,'docker')
    monkeypatch.setattr(module,'docker',docker)
    monkeypatch.setattr(module,'inspect',lambda name:{'State':{'Running':running if len(calls)==1 else True}})
    if running:
        with pytest.raises(RuntimeError,match='still running'):
            module.restore_previous('fuelscope','fuelscope-rollback-test','unless-stopped',True,True)
        assert not any(c[0]=='start' for c in calls)
    else:
        module.restore_previous('fuelscope','fuelscope-rollback-test','unless-stopped',True,True)
        assert calls[-1]==('start','fuelscope')


def test_failed_removal_preserves_stopped_release_and_restores_previous(monkeypatch):
    import subprocess
    calls=[]
    def docker(*args,**kwargs):
        calls.append(args)
        if args[0]=='ps':return ''
        if args[0]=='rm':raise subprocess.CalledProcessError(1,'docker')
    monkeypatch.setattr(module,'docker',docker)
    monkeypatch.setattr(module,'inspect',lambda name:{'State':{'Running':True}})
    module.restore_previous('fuelscope','fuelscope-rollback-test','unless-stopped',True,True)
    assert ('rename','fuelscope','fuelscope-failed-test') in calls
    assert calls.index(('rename','fuelscope','fuelscope-failed-test'))<calls.index(('rename','fuelscope-rollback-test','fuelscope'))
    assert calls[-1]==('start','fuelscope')
    assert all('-v' not in c for c in calls)


def test_retention_preserves_latest_seven_and_all_container_or_image_rollback_references(tmp_path, monkeypatch):
    paths = archives(tmp_path, monkeypatch, retained=[('fuelscope-rollback-20260101T000000Z', 'old'), ('another-retained', 'fuelscope:release-20260102T000000Z')])
    assert module.prune_backups(report_only=True, now=NOW) == [paths[2].name]
    assert all(p.exists() for p in paths)
    assert module.prune_backups(now=NOW) == [paths[2].name]
    assert all(p.exists() for p in paths if p != paths[2])


def test_retention_never_touches_mounted_legacy_or_unrecognised_contents(tmp_path, monkeypatch):
    mounted = tmp_path/'backups'/'20260101T000000Z'
    paths = archives(tmp_path, monkeypatch, mounted=[mounted])
    metadata = json.loads((paths[1]/'deployment.json').read_text())
    del metadata['healthy']
    (paths[1]/'deployment.json').write_text(json.dumps(metadata))
    (paths[2]/'do-not-delete.txt').write_text('unknown content')
    assert module.prune_backups(now=NOW) == []
    assert all((p/'prices.sqlite3').exists() for p in paths)


def test_retention_keeps_every_recent_backup_even_beyond_seven(tmp_path, monkeypatch):
    paths = archives(tmp_path, monkeypatch)
    assert module.prune_backups(now=datetime.datetime(2026, 1, 20, tzinfo=datetime.timezone.utc)) == []
    assert all(p.exists() for p in paths)


def test_retention_fails_closed_without_complete_docker_inventory(tmp_path, monkeypatch):
    paths = archives(tmp_path, monkeypatch)
    monkeypatch.setattr(module, 'docker', lambda *args, **kwargs: '')
    with pytest.raises(RuntimeError, match='absent'):
        module.prune_backups(now=NOW)
    assert all(p.exists() for p in paths)

def test_stopped_service_recovery_checks_volume_conflicts_and_starts_by_id(tmp_path,monkeypatch):
    obj={'Name':'/fuelscope','Id':'original','State':{'Running':False,'Status':'exited'},
         'Config':{'Env':['FUEL_MODE=live','DATA_DIR=/data']},
         'HostConfig':{'PortBindings':{'8000/tcp':[]}},
         'Mounts':[dict(Name='fuelscope-data',Source=str(tmp_path),Type='volume',Destination='/data',RW=True)]}
    calls=[]
    conflicts=['other']
    def fake(*a,**kw):
        calls.append(a)
        if a[0]=='volume':return str(tmp_path)
        if a[0]=='ps':return '\n'.join(conflicts)
    monkeypatch.setattr(module,'docker',fake)
    monkeypatch.setattr(module,'inspect',lambda name:obj)
    monkeypatch.setattr(module,'health',lambda *a,**kw:calls.append(('health',kw['quick'])) or 'retained')
    with pytest.raises(RuntimeError,match='database'):module.recover()
    (tmp_path/'live.sqlite3').write_bytes(b'SQLite format 3\0')
    with pytest.raises(RuntimeError,match='conflict'):module.recover()
    assert not any(c[0]=='start' for c in calls)
    conflicts.clear()
    module.recover()
    assert calls[-2:]==[('start','original'),('health',True)]
    obj['Mounts'][0]['RW']=False
    with pytest.raises(RuntimeError,match='writable'):module.recover()
    assert not any(c[0] in ('create','rm','build') for c in calls)


def test_short_certificate_and_menu(tmp_path):
    from scripts import server_health as health, maintenance
    assert [health.certificate_state(n) for n in (-.1,.99,3,6)]==[
        'expired','approaching expiry','short-lived renewal window','valid']
    log=tmp_path/'renewal.log'
    log.write_text(datetime.datetime.now().isoformat()+' Failed to renew certificate for 132.145.21.179')
    assert health.renewal_evidence('https://132.145.21.179',log).startswith('failure')
    assert health.renewal_evidence('https://other.org',log)=='unknown'
    assert '--recover' in maintenance.command('my-server','FuelScope','5')[-1]
    assert '--quick' in maintenance.command('user@host','/srv/FuelScope','1')[-1]
    assert '--backup-retention-report' in maintenance.command('host','repo','8')[-1]
    for bad in ('../repo','abc;exit','$(echo bad)'):
        with pytest.raises(ValueError):maintenance.command('host',bad,'5')
    with pytest.raises(ValueError):module.retain_recovery_points(releases=1)


@pytest.mark.parametrize('failure',['build','copy'])
def test_build_or_copy_failure_never_stops_active(tmp_path,monkeypatch,failure):
    obj={'Name':'/fuelscope','Id':'first','State':{'Running':True},
         'Config':{'Env':['FUEL_MODE=live','DATA_DIR=/data']},
         'HostConfig':{'NetworkMode':'bridge','PortBindings':{'8000/tcp':[]}},
         'Mounts':[dict(Name='fuelscope-data',Source=str(tmp_path),Type='volume',Destination='/data',RW=True)]}
    (tmp_path/'live.sqlite3').write_bytes(b'SQLite format 3\0')
    calls=[]
    def fake(*a,**kw):
        calls.append(a[0])
        if a[0]=='volume':return str(tmp_path)
        if a[0]=='build' and failure=='build':raise RuntimeError('build failed')
        return ''
    monkeypatch.setattr(module,'ROOT',tmp_path)
    monkeypatch.setattr(module,'docker',fake)
    monkeypatch.setattr(module,'inspect',lambda _:obj)
    with pytest.raises(RuntimeError,match='build failed|backup failed'):module.update(quick=True)
    assert 'build' in calls and not {'stop','rename','create','rm','start'}.intersection(calls)
