import importlib.util
from pathlib import Path
import pytest

spec=importlib.util.spec_from_file_location('oracle_update',Path(__file__).parents[2]/'scripts/update_oracle.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

def test_update_stops_collector_before_new_container_and_rolls_back_on_failed_health(tmp_path,monkeypatch):
    original={'State':{'Running':True},'Config':{'Env':['DATA_DIR=/data'],'Cmd':['python','-m','uvicorn','backend.main:app']},'Mounts':[{'Name':'fuelscope-data','Destination':'/data','Type':'volume','RW':True}],'HostConfig':{'NetworkMode':'bridge','PortBindings':{'8000/tcp':[{'HostIp':'127.0.0.1','HostPort':'8000'}]},'RestartPolicy':{'Name':'unless-stopped'}}}
    calls=[]
    monkeypatch.setattr(module,'ROOT',tmp_path)
    monkeypatch.setattr(module,'inspect',lambda name:original)
    monkeypatch.setattr(module,'docker',lambda *args,**kwargs:calls.append(args) or '')
    monkeypatch.setattr(module,'health',lambda *args:(_ for _ in ()).throw(RuntimeError('Failed test health')))
    with pytest.raises(RuntimeError,match='previous container restarted'):module.update()
    commands=[c[0] for c in calls]
    assert commands.index('build')<commands.index('stop')<commands.index('create')<commands.index('start')
    assert calls[-1]==('start','fuelscope')
    assert not any('volume' in c and 'rm' in c for c in calls)
    create=next(c for c in calls if c[0]=='create')
    assert 'DATA_DIR=/data' in create and 'FUEL_MODE=live' in create
    assert next(c for c in calls if c[0]=='exec')[4].find('original.backup(copy)')>=0
