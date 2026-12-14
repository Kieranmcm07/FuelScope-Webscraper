#!/usr/bin/env python3
"""Run explicitly on Oracle. No SSH, Git operations or remote deployment.
Preserves existing container env/mounts/ports; never deletes the data volume.
"""
import argparse
import datetime
import json
import os
import re
import shutil
import sqlite3
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from contextlib import closing, contextmanager

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def maintenance_lock():
    import fcntl  # Oracle/Linux only; serialize updates, rollback and cleanup.
    with (ROOT/'.fuelscope-maintenance.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError('Another FuelScope maintenance command is running.') from None
        try:
            yield
        finally:
            fcntl.flock(lock, fcntl.LOCK_UN)

def prune_backups(report_only=False, now=None, ignored_containers=(), require_integrity=False, archives_to_keep=7, days=30):
    """Prune only recognised, completed, unreferenced archives; never Docker data.

    Legacy/incomplete archives and archives belonging to retained containers stay.
    Docker inspection failure must fail closed, before any filesystem deletion.
    """
    base = ROOT/'backups'
    if not base.exists() or base.is_symlink():
        return []
    rows = docker('ps', '-a', '--format', '{{.Names}}\t{{.Image}}', capture=True).splitlines()
    containers, images = set(), set()
    for row in rows:
        parts = row.split('\t')
        if len(parts) != 2:
            raise RuntimeError('Backup retention skipped: container inventory is incomplete.')
        containers.add(parts[0])
        if parts[0] not in ignored_containers:
            images.add(parts[1])
    if 'fuelscope' not in containers:
        raise RuntimeError('Backup retention skipped: fuelscope container is absent.')
    mounts = []
    for line in docker('inspect', '--format', '{{json .Mounts}}', *sorted(containers), capture=True).splitlines():
        mounts.append(json.loads(line))
    if len(mounts) != len(containers):
        raise RuntimeError('Backup retention skipped: mount inventory is incomplete.')
    sources = [Path(m['Source']).resolve() for group in mounts for m in group if m.get('Source')]
    now = now or datetime.datetime.now(datetime.timezone.utc)
    archives = []
    for directory in base.iterdir():
        if directory.is_symlink() or not directory.is_dir() or not re.fullmatch(r'\d{8}T\d{6}Z', directory.name):
            continue
        resolved = directory.resolve()
        if resolved.parent != base.resolve() or any(resolved == p or resolved in p.parents or p in resolved.parents for p in sources):
            continue
        files = list(directory.iterdir())
        if not files or any(p.is_symlink() or not p.is_file() or p.stat().st_nlink != 1 or (p.name != 'deployment.json' and p.suffix not in ('.db', '.sqlite', '.sqlite3')) for p in files):
            continue
        try:
            info = json.loads((directory/'deployment.json').read_text())
            stamp = datetime.datetime.strptime(directory.name, '%Y%m%dT%H%M%SZ').replace(tzinfo=datetime.timezone.utc)
        except (ValueError, OSError):
            continue
        if not isinstance(info, dict) or info.get('healthy') is not True or info.get('container') != 'fuelscope' or info.get('rollback') != 'fuelscope-rollback-'+directory.name or info.get('image') != 'fuelscope:release-'+directory.name:
            continue
        archives.append((stamp, directory, info, files))
    archives.sort(key=lambda item: item[0], reverse=True)
    removed = []
    for index, (stamp, directory, info, files) in enumerate(archives):
        if index < archives_to_keep or now-stamp <= datetime.timedelta(days=days) or info['rollback'] in containers - set(ignored_containers) or info['image'] in images:
            continue
        if require_integrity and not verify_backup(directory):
            print('Retained archive requiring integrity review: '+directory.name)
            continue
        print(('Would remove archive: ' if report_only else 'Removing archive: ')+directory.name)
        if not report_only:
            # No recursive removal: only the validated archive files above.
            for path in files:
                path.unlink()
            directory.rmdir()
        removed.append(directory.name)
    print(('Eligible backup archives: ' if report_only else 'Pruned backup archives: ')+str(len(removed)))
    return removed


def verify_backup(directory):
    """Immutable read-only connections: no WAL files or database writes."""
    databases = [p for p in directory.iterdir() if p.suffix in ('.sqlite3', '.sqlite', '.db')]
    if not databases:
        return False
    try:
        for path in databases:
            if path.is_symlink() or not path.is_file() or path.stat().st_nlink != 1:
                return False
            with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro&immutable=1', uri=True)) as conn:
                if conn.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
                    return False
                if not conn.execute("SELECT 1 FROM sqlite_master WHERE name='stations'").fetchone() or not conn.execute('SELECT 1 FROM stations LIMIT 1').fetchone():
                    return False
        return True
    except (sqlite3.Error, OSError):
        return False


def retain_recovery_points(report_only=True, now=None, *, releases=3, archives=7, days=30):
    """Retain >=3 verified rollback containers, 7 archives and everything <=30 days."""
    if releases < 3 or archives < 7 or not 30 <= days <= 36500:
        raise ValueError('Unsafe retention policy.')
    print(f'Keep at least {releases} checked releases, {archives} archives and all backups within {days} days.')
    now = now or datetime.datetime.now(datetime.timezone.utc)
    base = ROOT/'backups'
    if not base.is_dir() or base.is_symlink():
        return []
    free_before = shutil.disk_usage(ROOT).free
    active = inspect('fuelscope')
    if not active['State']['Running']:
        raise RuntimeError('Retention refused: active FuelScope is not running.')
    # Validate complete mount inventory before planning any destructive operation.
    prune_backups(report_only=True, now=now)
    rows = docker('ps', '-a', '--format', '{{.Names}}\t{{.Image}}', capture=True).splitlines()
    names = {row.split('\t')[0] for row in rows}
    points = []
    for path in sorted(base.iterdir(), reverse=True):
        if path.is_symlink() or not path.is_dir() or not re.fullmatch(r'\d{8}T\d{6}Z', path.name):
            continue
        if any(f.is_symlink() or not f.is_file() or f.stat().st_nlink != 1 or
               (f.name != 'deployment.json' and f.suffix not in ('.sqlite3', '.sqlite', '.db')) for f in path.iterdir()):
            continue
        try:
            info = json.loads((path/'deployment.json').read_text())
            stamp = datetime.datetime.strptime(path.name, '%Y%m%dT%H%M%SZ').replace(tzinfo=datetime.timezone.utc)
            old = 'fuelscope-rollback-'+path.name
            if info.get('container') != 'fuelscope' or info.get('healthy') is not True or info.get('rollback') != old or info.get('image') != 'fuelscope:release-'+path.name or old not in names:
                continue
            container = inspect(old)
            if container['State']['Running'] or container['HostConfig']['RestartPolicy']['Name'] != 'no':
                continue
            if not any(m.get('Name') == 'fuelscope-data' for m in container['Mounts']):
                continue
            # An image must still exist locally for this to count as a recovery point.
            docker('image', 'inspect', container['Image'], capture=True)
            points.append((stamp, path, old, container))
        except (ValueError, OSError, KeyError, subprocess.CalledProcessError):
            continue
    verified = [point for point in points if verify_backup(point[1])]
    if len(verified) < releases:
        print('Retention skipped: fewer than requested integrity-checked rollback points. Nothing removed.')
        return []
    protected = {point[2] for point in verified[:releases]}
    # A manifest describes the newly built image. Its paired rollback
    # container is the *previous* build, so match the actual tag as well.
    for _,path,old,_ in verified:
        info = json.loads((path/'deployment.json').read_text())
        if info.get('verification')=='verified':
            protected.add(old)
            protected.update(p[2] for p in verified if p[3]['Config'].get('Image')==info['image'])
            break
    obsolete = [p for p in points if p[2] not in protected and now-p[0] > datetime.timedelta(days=days)]
    # Keep invalid/unrecognised archives for investigation, never delete them here.
    obsolete = [p for p in obsolete if p in verified]
    surviving_names = names - {p[2] for p in obsolete}
    surviving_images = {inspect(n)['Image'] for n in surviving_names}
    removed = []
    for _, path, old, container in obsolete:
        print(('Would remove stopped rollback: ' if report_only else 'Removing stopped rollback: ')+old)
        if not report_only:
            current = inspect(old)
            if current['State']['Running'] or current['Id'] != container['Id']:
                raise RuntimeError('Retention stopped: container changed during review.')
            docker('rm', old)  # Never -v, never force, never the active container.
        removed.append(old)
    # Only explicit FuelScope release tags, never IDs, base images or unrelated tags.
    candidates = {p[3]['Config'].get('Image', '') for p in obsolete if p[3]['Image'] not in surviving_images}
    references = {row.split('\t')[1] for row in rows if row.split('\t')[0] not in removed}
    for tag in sorted(candidates):
        if not re.fullmatch(r'fuelscope:release-\d{8}T\d{6}Z', tag) or tag in references:
            continue
        print(('Would remove unused release tag: ' if report_only else 'Removing unused release tag: ')+tag)
        if not report_only:
            # Docker refuses images still used by any container; never force removal.
            try:
                docker('image', 'rm', tag, capture=True)
            except subprocess.CalledProcessError:
                print('Release image retained: still referenced or removal unavailable.')
    # Only prune after verified replacement recovery points exist.
    prune_backups(report_only=report_only, now=now, ignored_containers=removed if report_only else (), require_integrity=True, archives_to_keep=archives, days=days)
    free_after = shutil.disk_usage(ROOT).free
    remaining = sum(p.stat().st_size for p in base.glob('*/*') if p.is_file() and not p.is_symlink())
    print(f'Free disk: {free_after // 1048576} MiB; reclaimed: {max(0, free_after-free_before) // 1048576} MiB; backup files: {remaining // 1048576} MiB.')
    return removed

def docker(*args, capture=False):
    return subprocess.run(['docker', *args], check=True, text=True,
                          timeout=1200 if args[0] == 'build' else 120,
                          stdout=subprocess.PIPE if capture else None,
                          stderr=subprocess.PIPE if capture else None).stdout

def inspect(name):
    return json.loads(docker('inspect', name, capture=True))[0]

def restart_option(policy):
    value = policy.get('Name') or 'no'
    if value == 'on-failure' and policy.get('MaximumRetryCount'):
        value += ':'+str(policy['MaximumRetryCount'])
    return value

def readiness(status, started):
    if status.get('mode') != 'live' or status.get('database_available') is not True:
        return 'failed'
    if not status.get('collector_active'):
        return 'no_collector'
    if not status.get('last_success') or not status.get('station_count'):
        return 'no_snapshot'
    try:
        fresh = datetime.datetime.fromisoformat(status['last_success'].replace('Z', '+00:00')) >= started
    except (ValueError, TypeError):
        return 'failed'
    return 'verified' if fresh and not status.get('stale') else 'retained'


def health(name, port, observe_seconds=660, quick=False):
    started_at = inspect(name)['State']['StartedAt']
    started_at = re.sub(r'\.(\d+)', lambda m: '.' + m.group(1)[:6].ljust(6, '0'), started_at)
    started = datetime.datetime.fromisoformat(started_at.replace('Z', '+00:00'))
    code = "import json,urllib.request; print(json.dumps(json.load(urllib.request.urlopen('http://127.0.0.1:"+str(port)+"/api/status',timeout=5))))"
    began = time.monotonic()
    last_state = None
    while True:
        elapsed = time.monotonic()-began
        try:
            status = json.loads(docker('exec', name, 'python', '-c', code, capture=True))
            state = readiness(status, started)
        except (subprocess.SubprocessError, ValueError):
            state = 'unavailable'
        if state != last_state:
            detail = 'checking startup; fresh collection not required' if quick else 'observing regular collection; no upstream request triggered'
            print('Readiness: '+state+' ('+detail+').')
            last_state = state
        if state == 'verified':
            return state
        if quick and state == 'retained' and status.get('database_available') is True and status.get('station_count', 0) > 0 and status.get('stale') is False:
            print('QUICK UPDATE: existing prices available and collector active. Fresh collection not verified; normal collection continues.')
            return 'retained'
        if elapsed >= 60 and state in ('failed', 'unavailable', 'no_collector'):
            raise RuntimeError('Application/API/collector readiness failed.')
        if elapsed >= observe_seconds:
            if state == 'retained':
                print('DEGRADED: retained live prices available; fresh collection not verified. No outage-driven rollback. Check health after the next scheduled attempt.')
                return 'retained'
            raise RuntimeError('No usable live snapshot became available within the readiness window.')
        time.sleep(5)

def inventory():
    base = ROOT/'backups'
    if base.is_dir() and not base.is_symlink():
        for path in sorted(base.iterdir(), reverse=True):
            if path.is_symlink() or not path.is_dir() or not re.fullmatch(r'\d{8}T\d{6}Z', path.name):
                continue
            size = sum(p.stat().st_size for p in path.iterdir() if p.is_file() and not p.is_symlink())
            print(f'Backup {path.name} UTC  {size/1048576:.1f} MiB')
    names = docker('ps','-a','--format','{{.Names}}',capture=True).splitlines()
    ids = set()
    for name in names:
        obj = inspect(name)
        ids.add(obj['Image'])
        if re.fullmatch(r'fuelscope(?:-(?:rollback|failed)-\d{8}T\d{6}Z)?', name):
            print(name, obj['State']['Status'], obj['Image'][:19])
    rows = docker('image','ls','--no-trunc','--format','{{.Repository}}:{{.Tag}}\t{{.ID}}\t{{.Size}}',capture=True)
    for row in rows.splitlines():
        tag, image, size = row.split('\t')
        if re.fullmatch(r'fuelscope:release-\d{8}T\d{6}Z',tag) and image not in ids:
            print('Unreferenced release (review only)',tag,size)
    print('Free disk MiB:',shutil.disk_usage(ROOT).free//1048576)


def check_owner(name, obj):
    """Never start a collector against a missing, shadowed or replacement data directory."""
    env = dict(item.split('=',1) for item in obj['Config']['Env'] if '=' in item)
    directory = env.get('DATA_DIR','/app/data')
    mounts = [m for m in obj['Mounts'] if m.get('Name')=='fuelscope-data']
    if (obj.get('Name') != '/'+name or len(mounts)!=1 or mounts[0].get('Type')!='volume'
            or not mounts[0].get('RW') or mounts[0]['Destination']!=directory
            or any(m['Destination'].startswith(directory.rstrip('/')+'/') for m in obj['Mounts'])
            or env.get('FUEL_MODE')!='live' or env.get('SYNC_ENABLED','true').lower() not in ('true','1','yes','on')):
        raise RuntimeError('Expected a live FuelScope collector and writable fuelscope-data mount. Nothing started.')
    source = docker('volume','inspect','--format','{{.Mountpoint}}','fuelscope-data',capture=True).strip()
    db = Path(source)/'live.sqlite3'
    if not source or mounts[0]['Source']!=source or db.is_symlink() or not db.is_file():
        raise RuntimeError('Existing volume or live database could not be verified. Nothing started.')
    with db.open('rb') as stream:
        if stream.read(16)!=b'SQLite format 3\0':
            raise RuntimeError('Live database header missing. Nothing started.')
    ports = [int(p.split('/')[0]) for p in obj['HostConfig']['PortBindings'] if p.endswith('/tcp')]
    if len(ports)!=1:
        raise RuntimeError('Unexpected backend port configuration.')
    return ports[0]


def exclusive(allowed=None):
    rows = docker('ps','--filter','volume=fuelscope-data','--format','{{.Names}}',capture=True).splitlines()
    names = docker('ps','--format','{{.Names}}',capture=True).splitlines()
    if any(n!=allowed for n in rows+ [n for n in names if n.startswith('fuelscope')]):
        raise RuntimeError('Another FuelScope container or data volume user is running. Resolve the conflict first.')


def recover():
    obj = inspect('fuelscope')
    port = check_owner('fuelscope', obj)
    if obj['State'].get('Status')!='exited' or obj['State']['Running']:
        raise RuntimeError('Recovery only starts an existing exited container. See diagnostics.')
    exclusive()
    docker('start',obj['Id'])
    state = health('fuelscope', port, observe_seconds=60, quick=True)
    print('Existing backend started. Readiness:',state)


def rollback(record):
    record = Path(record)
    if record.is_symlink() or record.parent.is_symlink() or record.resolve().parent.parent != (ROOT/'backups').resolve() or record.name != 'deployment.json':
        raise RuntimeError('Rollback requires a local backups/<timestamp>/deployment.json manifest.')
    info = json.loads(record.read_text())
    name, old = info['container'], info['rollback']
    if name != 'fuelscope' or not re.fullmatch(r'fuelscope-rollback-\d{8}T\d{6}Z', old) or old != 'fuelscope-rollback-'+record.parent.name:
        raise RuntimeError('Rollback manifest does not identify an owned FuelScope recovery point.')
    previous = inspect(old)  # Fail before touching the running service if rollback is absent.
    if previous['State']['Running'] or not any(m.get('Name') == 'fuelscope-data' for m in previous['Mounts']):
        raise RuntimeError('Rollback requires a stopped FuelScope container on the existing data volume.')
    port = check_owner(old,previous)
    docker('image','inspect',previous['Image'],capture=True)
    if not (record.parent/'live.sqlite3').is_file() or not verify_backup(record.parent):
        raise RuntimeError('Backup integrity check failed. No containers changed.')
    exclusive(name)
    names = docker('ps','-a','--format','{{.Names}}',capture=True).splitlines()
    failed = 'fuelscope-failed-'+record.parent.name
    if name in names:
        current = inspect(name)
        check_owner(name,current)
        if current['Config']['Image'] != info['image'] or failed in names:
            raise RuntimeError('Manifest does not match the replacement or a previous recovery exists.')
        docker('stop', '--time', '60', name)
        docker('update','--restart','no',name)
        docker('rename',name,failed)
    exclusive()
    docker('rename', old, name)
    docker('update', '--restart', info['restart'], name)
    docker('start', name)
    health(name, port)
    print('Previous image restored; existing database/history retained.')

def stop_for_recovery(name):
    """A failed/timed-out stop may already have stopped the container."""
    try:
        docker('stop', '--time', '60', name)
    except (subprocess.SubprocessError, OSError):
        if inspect(name)['State']['Running']:
            raise RuntimeError('Recovery blocked: replacement is still running; previous collector was not started.') from None


def restore_previous(name, old, policy, created, renamed):
    if created:
        stop_for_recovery(name)
        try:
            docker('rm', name)
        except (subprocess.SubprocessError, OSError):
            # Keep a stopped failed release for inspection if removal is unavailable.
            failed = old.replace('fuelscope-rollback-', 'fuelscope-failed-')
            docker('update', '--restart', 'no', name)
            docker('rename', name, failed)
    if renamed:
        docker('rename', old, name)
    docker('update', '--restart', policy, name)
    exclusive()
    docker('start', name)
    if not inspect(name)['State']['Running']:
        raise RuntimeError('Previous container was restored but is not running. Inspect its state before retrying.')


def update(quick=False):
    name = 'fuelscope'
    original = inspect(name)
    config, host = original['Config'], original['HostConfig']
    data = [m for m in original['Mounts'] if m.get('Name') == 'fuelscope-data']
    if len(data) != 1 or not original['State']['Running']:
        raise RuntimeError('Expected a running fuelscope container with the existing fuelscope-data volume.')
    check_owner(name,original)
    exclusive(name)
    if shutil.disk_usage(ROOT).free < 1024**3:
        raise RuntimeError('Less than 1 GiB free in the checkout filesystem. Review disk usage before building or backing up.')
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
    # Do not retain another database copy inside every stopped rollback container.
    cleanup = "from pathlib import Path; p=Path("+repr(destination)+"); assert p.parent==Path('/tmp') and p.name.startswith('fuelscope-backup-'); [(f.unlink()) for f in p.iterdir() if f.is_file() and not f.is_symlink()]; p.rmdir()"
    docker('exec', name, 'python', '-c', cleanup)
    for path in backup.iterdir():
        if path.is_file(): os.chmod(path, 0o600)
    if not (backup/'live.sqlite3').is_file() or not verify_backup(backup):
        raise RuntimeError('Copied backup failed integrity verification. Existing backend left running.')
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
        exclusive(name)
        if inspect(name)['Id'] != original['Id']:
            raise RuntimeError('Active container changed during backup.')
        created=False
        renamed=False
        try:
            docker('stop','--time','60',name)
            docker('update','--restart','no',name)
            docker('rename',name,old);renamed=True
            docker(*args, capture=True);created=True
            exclusive()
            docker('start',name)
            verification = health(name,port,observe_seconds=60,quick=True) if quick else health(name,port)
        except BaseException:
            # A signal/CLI timeout can happen after Docker completed a rename or
            # create but before Python set its flag. Reconcile names before recovery.
            try:
                present = set(docker('ps', '-a', '--format', '{{.Names}}', capture=True).splitlines())
            except (subprocess.SubprocessError, OSError):
                if not (created and renamed):
                    raise RuntimeError('Recovery inventory unavailable; retained containers and data preserved. Inspect Docker before retrying.') from None
                present = set()  # Completed steps are already known.
            renamed = renamed or old in present
            if renamed and not created and name in present:
                if inspect(name)['Config'].get('Image') != image:
                    raise RuntimeError('Deployment interrupted; unexpected active container. Retained rollback preserved for manual recovery.') from None
                created = True
            restore_previous(name, old, policy, created, renamed)
            raise RuntimeError('Update failed; previous container restarted. Database volume retained.') from None
    print('Update running; verification='+str(verification)+'. Backup and rollback metadata: '+str(record))
    print('Rollback: sudo python3 scripts/update_oracle.py --rollback '+str(record))
    print('Previous container is stopped with automatic restart disabled. No simultaneous collectors.')
    # Cleanup is always separate and requires explicit operator confirmation.
    try:
        metadata = json.loads(record.read_text())
        metadata['healthy'] = True
        metadata['verification'] = verification
        record.write_text(json.dumps(metadata, indent=2))
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        print('Running deployment retained. Manifest incomplete. Review the backup manually.')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__,allow_abbrev=False)
    actions=parser.add_mutually_exclusive_group()
    actions.add_argument('--recover',action='store_true')
    actions.add_argument('--inventory',action='store_true')
    parser.add_argument('--keep-releases', type=int, default=3)
    parser.add_argument('--keep-archives', type=int, default=7)
    parser.add_argument('--keep-days', type=int, default=30)
    actions.add_argument('--rollback',metavar='DEPLOYMENT_JSON')
    actions.add_argument('--backup-retention-report',action='store_true',help='Dry-run integrity checks and obsolete rollback/container/image/archive report; no deployment.')
    actions.add_argument('--prune-backups',action='store_true',help='Apply bounded recovery-point retention without deploying; never removes the data volume.')
    actions.add_argument('--quick',action='store_true',help='Verify startup and retained data without requiring a fresh collection.')
    options=parser.parse_args()
    retention = options.backup_retention_report or options.prune_backups
    if not retention and any(arg.startswith('--keep-') for arg in sys.argv):
        parser.error('Retention settings require a preview or cleanup action.')
    os.umask(0o077)
    try:
        with maintenance_lock():
            if options.rollback: rollback(options.rollback)
            elif options.recover: recover()
            elif options.inventory: inventory()
            elif retention:
                policy = dict(releases=options.keep_releases, archives=options.keep_archives, days=options.keep_days)
                retain_recovery_points(report_only=True, **policy)
                if options.prune_backups and input('Type DELETE to apply this retention policy: ')=='DELETE':
                    retain_recovery_points(report_only=False, **policy)
            else: update(quick=True) if options.quick else update()
    except (subprocess.SubprocessError, RuntimeError, OSError, ValueError, KeyError, TypeError) as error:
        # CalledProcessError may contain env-bearing command details: never print it.
        print(str(error) if isinstance(error,RuntimeError) else 'Docker/update operation failed. Service and volume were not intentionally deleted; inspect container state before retrying.',file=sys.stderr)
        sys.exit(1)
