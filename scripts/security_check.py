#!/usr/bin/env python3
"""Read-only source/history check. Reports paths/counts, never secret values."""
from pathlib import Path
import re
import subprocess
from export_project import ROOT, safe_path

SECRET = re.compile(rb'''(?im)^[ \t]*(?:export\s+)?["']?(?:FUEL_FINDER_CLIENT_(?:ID|SECRET)|BREVO_API_KEY|EMAIL_TOKEN_SECRET|SMTP_(?:PASSWORD|PASS)|API_KEY|ACCESS_TOKEN|REFRESH_TOKEN|(?:[\w.-]+[_.-])?(?:KEY[_-]?STORE|STORE|KEY|SIGNING|RELEASE)[_-]?(?:PASSWORD|PASS|PWD))["']?[ \t]*[:=][ \t]*["']?([^\r\n"'#]+)''')

def suspicious(data):
    # JKS / JCEKS magic or a PKCS#12 v3 header with the PKCS#7 data OID.
    # Also refuse renamed signing files in a tracked source archive.
    if data.startswith((b'\xfe\xed\xfe\xed', b'\xce\xce\xce\xce')) or (
            data.startswith(b'\x30') and b'\x02\x01\x03' in data[:10]
            and b'\x06\x09\x2a\x86\x48\x86\xf7\x0d\x01\x07\x01' in data[:32]):
        return True
    if re.search(rb'-----BEGIN (?:RSA |DSA |EC |ENCRYPTED |OPENSSH )?PRIVATE KEY-----', data):
        return True
    if re.search(rb'(?i)(?:xkeysib-|gh[pousr]_|github_pat_|Bearer )[A-Za-z0-9_.-]{24,}',data):
        return True
    return any(value.strip() and value.strip().lower() not in (b'{', b'example', b'placeholder', b'change-me', b'your_client_id', b'your_client_secret', b'<your private transactional API key>'.lower(), b'<random secret of at least 32 characters>')
               for value in SECRET.findall(data))


def known_local_secrets(root):
    from dotenv import dotenv_values
    values = dotenv_values(root / '.env') if (root / '.env').exists() else {}
    return [v.encode() for k, v in values.items() if v and len(v) >= 12 and k in
            ('FUEL_FINDER_CLIENT_ID', 'FUEL_FINDER_CLIENT_SECRET', 'BREVO_API_KEY', 'EMAIL_TOKEN_SECRET','SMTP_PASSWORD','SMTP_PASS')]


def main():
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    issues = []
    for name in filter(None, names):
        path = ROOT / name
        if not safe_path(name) and name != 'data/.gitkeep':
            issues.append(name + ' (excluded source category tracked)')
        elif path.is_file() and suspicious(path.read_bytes()):
            issues.append(name + ' (possible populated secret)')
    # Relevant filename history only. No history rewriting or secret output.
    history = subprocess.check_output(['git', 'log', '--all', '--pretty=format:', '--name-only', '--',
        '.env', '**/.env', '.env.*', '**/.env.*', '*.pem', '*.key', '*credentials*.json', '*token-response*.json'], cwd=ROOT).decode()
    historic = sorted({n for n in history.splitlines() if n and not safe_path(n)})
    print('Tracked source findings:', len(issues))
    for issue in issues:
        print('Review:', issue)
    print('Sensitive historical paths:', len(historic))
    for name in historic:
        print('Review history:', name)
    # Compare local secrets in memory only, never print their values or hashes.
    secrets = known_local_secrets(ROOT)
    objects = subprocess.check_output(['git', 'rev-list', '--objects', '--all', '--', '.env*', '**/.env*',
        'backend/config.py', 'backend/email_alerts.py', 'README.md', 'docs/*.md'], cwd=ROOT).decode().splitlines()
    objects = [(row.split(' ', 1)[0], row.split(' ', 1)[1]) for row in objects if ' ' in row]
    historic_findings = set()
    if objects:
        result = subprocess.run(['git', 'cat-file', '--batch'], cwd=ROOT, input=''.join(oid+'\n' for oid, _ in objects).encode(), stdout=subprocess.PIPE, check=True).stdout
        offset = 0
        for oid, name in objects:
            end = result.index(b'\n', offset)
            header = result[offset:end].split()
            size = int(header[2]); data = result[end+1:end+1+size]; offset = end+size+2
            if header[1] == b'blob' and (suspicious(data) or any(s in data for s in secrets)):
                historic_findings.add(name)
    print('Historical configuration/document content findings:', len(historic_findings))
    for name in sorted(historic_findings):
        print('Review historical content:', name)
    files = [ROOT / n for n in names if n and (ROOT / n).is_file()]
    files += list((ROOT / 'frontend/dist').rglob('*')) if (ROOT / 'frontend/dist').exists() else []
    matches = [p.relative_to(ROOT).as_posix() for p in files if p.is_file() and any(s in p.read_bytes() for s in secrets)]
    print('Current local secrets found in tracked files/build:', len(matches))
    for name in matches:
        print('Review:', name)
    return bool(issues or historic or historic_findings or matches)


if __name__ == '__main__':
    raise SystemExit(main())
