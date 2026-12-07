#!/usr/bin/env python3
"""Read-only Oracle health report. Never fetches Fuel Finder or sends email."""
import argparse
import datetime
import json
from pathlib import Path
import shutil
import socket
import ssl
import subprocess
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def docker(*args):
    return subprocess.check_output(['docker', *args], text=True, stderr=subprocess.PIPE, timeout=20)


def certificate_days(url):
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError('Use a public HTTPS origin without credentials.')
    with socket.create_connection((parsed.hostname, parsed.port or 443), timeout=10) as sock:
        with ssl.create_default_context().wrap_socket(sock, server_hostname=parsed.hostname) as secure:
            expires = ssl.cert_time_to_seconds(secure.getpeercert()['notAfter'])
    return int((expires-datetime.datetime.now(datetime.timezone.utc).timestamp())/86400)


def report(https_url):
    result = {}
    disk = shutil.disk_usage(ROOT)
    result['disk'] = {'free_mib': disk.free//1048576, 'used_percent': round(100*disk.used/disk.total, 1)}
    base = ROOT/'backups'
    result['backup_mib'] = round(sum(f.stat().st_size for d in base.glob('*') if d.is_dir() and not d.is_symlink()
                                    for f in d.iterdir() if f.is_file() and not f.is_symlink())/1048576, 1)
    try:
        # Inspect only operational fields, never Config.Env or the complete log.
        result['container'] = json.loads(docker('inspect', '--format', '{{json .State}}', 'fuelscope'))
        result['container'] = {k: result['container'].get(k) for k in ('Status', 'Running', 'Restarting', 'OOMKilled', 'ExitCode', 'StartedAt')}
        result['restart_policy'] = docker('inspect', '--format', '{{.HostConfig.RestartPolicy.Name}}', 'fuelscope').strip()
        port = json.loads(docker('inspect', '--format', '{{json .HostConfig.PortBindings}}', 'fuelscope'))
        port = int(next(p.split('/')[0] for p in port if p.endswith('/tcp')))
        code = "import json,urllib.request; print(json.dumps(json.load(urllib.request.urlopen('http://127.0.0.1:"+str(port)+"/api/status',timeout=5))))"
        status = json.loads(docker('exec', 'fuelscope', 'python', '-c', code))
        result['api'] = {k: status.get(k) for k in ('mode', 'database_available', 'station_count', 'collector_active', 'collection_state', 'last_success', 'snapshot_age_seconds', 'next_refresh', 'last_attempt', 'recent_failures', 'refreshing', 'stale')}
        code = '''import os,pathlib,sqlite3,json,time,datetime
p=pathlib.Path(os.environ.get('DATA_DIR','/app/data'))/'live.sqlite3'
db=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True,timeout=2)
result={'database_mib':round(p.stat().st_size/1048576,1),'wal_mib':round(pathlib.Path(str(p)+'-wal').stat().st_size/1048576,1) if pathlib.Path(str(p)+'-wal').exists() else 0}
cutoff=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(days=1)).isoformat()
result['recent_collections']=[list(r) for r in db.execute('SELECT outcome,count(*) FROM sync_runs WHERE started_at>=? GROUP BY outcome',(cutoff,))]
if db.execute("SELECT 1 FROM sqlite_master WHERE name='email_outbox'").fetchone():
 result['email_queue_counts']=[list(r) for r in db.execute('SELECT state,count(*) FROM email_outbox GROUP BY state')]
db.close();print(json.dumps(result))'''
        result['storage'] = json.loads(docker('exec', 'fuelscope', 'python', '-c', code))
    except (subprocess.SubprocessError, ValueError, OSError, StopIteration):
        result['backend_check'] = 'Unavailable or incomplete; inspect Docker/service state locally. No raw error details logged.'
    try:
        result['https_certificate_days_remaining'] = certificate_days(https_url)
    except (ValueError, OSError):
        result['https_certificate_check'] = 'Failed certificate/connection validation; no TLS bypass attempted.'
    print(json.dumps(result, indent=2))
    api = result.get('api', {})
    return 0 if (api.get('mode') == 'live' and api.get('collector_active') and api.get('last_success') and not api.get('stale')
                 and not api.get('recent_failures') and result.get('https_certificate_days_remaining', 0) > 14
                 and disk.free > 1024**3 and disk.used/disk.total < .9 and 'storage' in result
                 and result.get('restart_policy') in ('always', 'unless-stopped')) else 2


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--https-url', default='https://132.145.21.179')
    raise SystemExit(report(parser.parse_args().https_url))
