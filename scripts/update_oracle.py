#!/usr/bin/env python3
"""Run explicitly on Oracle. No SSH, Git operations or remote deployment.
Preserves existing container env/mounts/ports; never deletes the data volume.
"""
import argparse
import datetime
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]

def docker(*args, capture=False):
    return subprocess.run(['docker', *args], check=True, text=True,
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.PIPE if capture else None).stdout

def inspect(name):
    return json.loads(docker('inspect', name, capture=True))[0]

def restart_option(policy):
    value = policy.get('Name') or 'no'
    if value == 'on-failure' and policy.get('MaximumRetryCount'):
        value += ':'+str(policy['MaximumRetryCount'])
    return value

def health(name, port):
    code = "import json,urllib.request; r=json.load(urllib.request.urlopen('http://127.0.0.1:"+str(port)+"/api/status',timeout=5)); assert r['mode']=='live'; assert r.get('last_success'); print('Cached live API healthy')"
    for _ in range(30):
        try:
            docker('exec', name, 'python', '-c', code, capture=True)
            return
        except subprocess.CalledProcessError:
            time.sleep(2)
    raise RuntimeError('Health check failed (live cached API did not become available).')

def rollback(record):
    info = json.loads(Path(record).read_text())
    name, old = info['container'], info['rollback']
    inspect(old)  # Fail before touching the running service if rollback is absent.
    docker('stop', '--time', '60', name)
    docker('rm', name)  # No -v; the named database volume is never removed.
    docker('rename', old, name)
    docker('update', '--restart', info['restart'], name)
    docker('start', name)
    health(name, info['port'])
    print('Previous image restored; existing database/history retained.')

def update():
    name = 'fuelscope'
    original = inspect(name)
    config, host = original['Config'], original['HostConfig']
    data = [m for m in original['Mounts'] if m.get('Name') == 'fuelscope-data']
    if len(data) != 1 or not original['State']['Running']:
        raise RuntimeError('Expected a running fuelscope container with the existing fuelscope-data volume.')
    if host.get('NetworkMode') not in ('default', 'bridge'):
        raise RuntimeError('Custom/host networking requires a reviewed manual update; nothing changed.')
    if host.get('Privileged') or host.get('Devices') or host.get('CapAdd') or host.get('Links'):
        raise RuntimeError('Nonstandard container privileges/devices/links require manual review; nothing changed.')
    ports = host.get('PortBindings') or {}
    tcp = [int(p.split('/')[0]) for p in ports if p.endswith('/tcp')]
    if len(tcp) != 1:
        raise RuntimeError('Expected exactly one published backend TCP port; nothing changed.')
    port = tcp[0]
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    image, old = 'fuelscope:release-'+stamp, 'fuelscope-rollback-'+stamp
    backup = ROOT/'backups'/stamp
    backup.mkdir(parents=True, mode=0o700)
    os.chmod(backup, 0o700)
    docker('build', '-t', image, str(ROOT))  # Existing service keeps running during build.
    # SQLite online backup API includes committed WAL transactions consistently.
    # No .env or credentials are copied into the backup or image.
    destination = '/tmp/fuelscope-backup-'+stamp
    code = '''import pathlib, sqlite3
source=pathlib.Path(SOURCE)
target=pathlib.Path(TARGET); target.mkdir(mode=0o700)
count=0
for path in source.iterdir():
 if path.is_file() and path.suffix in ('.sqlite3','.sqlite','.db'):
  with sqlite3.connect(str(path)) as original, sqlite3.connect(str(target/path.name)) as copy:
   original.backup(copy)
   assert copy.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
  count+=1
assert count, 'No SQLite database found in the expected volume'
'''.replace('SOURCE', repr(data[0]['Destination'])).replace('TARGET', repr(destination))
    docker('exec', name, 'python', '-c', code)
    docker('cp', name+':'+destination+'/.', str(backup))
    for path in backup.iterdir():
        if path.is_file(): os.chmod(path, 0o600)
    policy = restart_option(host.get('RestartPolicy', {}))
    record = backup/'deployment.json'
    record.write_text(json.dumps({'container':name,'rollback':old,'restart':policy,'port':port,'image':image}, indent=2))
    os.chmod(record, 0o600)
    env = dict(item.split('=',1) for item in config.get('Env',[]) if '=' in item)
    # Explicit local .env overlays permit new email configuration. Original values
    # otherwise survive without being printed or placed in command-line arguments.
    with tempfile.TemporaryDirectory(prefix='fuelscope-update-') as directory:
        secretfile=Path(directory)/'environment'
        secretfile.write_text('\n'.join(f'{k}={v}' for k,v in env.items())+'\n')
        os.chmod(secretfile,0o600)
        args=['create','--name',name,'--restart',policy,'--env-file',str(secretfile)]
        if (ROOT/'.env').is_file(): args += ['--env-file',str(ROOT/'.env')]
        args += ['--env','DATA_DIR='+data[0]['Destination'],'--env','FUEL_MODE=live',
                 '--env','REFRESH_SECONDS=300','--env','SYNC_ENABLED=true']
        for mount in original['Mounts']:
            if mount['Type'] not in ('volume','bind'):
                raise RuntimeError('Unsupported mount type; update aborted before stopping the service.')
            source = mount.get('Name') if mount['Type']=='volume' else mount['Source']
            args += ['--mount', f"type={mount['Type']},source={source},target={mount['Destination']}"+(',readonly' if not mount['RW'] else '')]
        for containerport, bindings in ports.items():
            for binding in bindings or []:
                ip=binding.get('HostIp') or '0.0.0.0'
                if ':' in ip: ip='['+ip+']'
                args += ['-p',f"{ip}:{binding['HostPort']}:{containerport}"]
        for key,value in (config.get('Labels') or {}).items(): args += ['--label',key+'='+value]
        if config.get('User'): args += ['--user',config['User']]
        if config.get('WorkingDir'): args += ['--workdir',config['WorkingDir']]
        if host.get('Memory'): args += ['--memory',str(host['Memory'])]
        if host.get('NanoCpus'): args += ['--cpus',str(host['NanoCpus']/1e9)]
        if host.get('LogConfig',{}).get('Type'): args += ['--log-driver',host['LogConfig']['Type']]
        for key,value in host.get('LogConfig',{}).get('Config',{}).items(): args += ['--log-opt',key+'='+value]
        entrypoint=config.get('Entrypoint') or []
        if len(entrypoint)>1:
            raise RuntimeError('Multi-part entrypoint requires a manual reviewed update; nothing stopped.')
        if entrypoint: args += ['--entrypoint',entrypoint[0]]
        args += [image]+(config.get('Cmd') or [])
        created=False
        renamed=False
        try:
            docker('stop','--time','60',name)
            docker('update','--restart','no',name)
            docker('rename',name,old);renamed=True
            docker(*args, capture=True);created=True
            docker('start',name)
            health(name,port)
        except Exception:
            if created:
                docker('stop','--time','60',name)
                docker('rm',name)
            if renamed: docker('rename',old,name)
            docker('update','--restart',policy,name);docker('start',name)
            raise RuntimeError('Update failed; previous container restarted. Database volume retained.') from None
    print('Healthy update. Backup and rollback metadata: '+str(record))
    print('Rollback: sudo python3 scripts/update_oracle.py --rollback '+str(record))
    print('Previous container is stopped with automatic restart disabled. No simultaneous collectors.')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rollback',metavar='DEPLOYMENT_JSON')
    options=parser.parse_args()
    os.umask(0o077)
    try:
        if options.rollback: rollback(options.rollback)
        else: update()
    except (subprocess.CalledProcessError, RuntimeError, OSError) as error:
        # CalledProcessError may contain env-bearing command details: never print it.
        print(str(error) if isinstance(error,RuntimeError) else 'Docker/update operation failed. Service and volume were not intentionally deleted; inspect container state before retrying.',file=sys.stderr)
        sys.exit(1)
