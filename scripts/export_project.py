#!/usr/bin/env python3
"""Export reviewed, Git-tracked source only. Never zip the working directory."""
import argparse
from pathlib import Path, PurePosixPath
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PRIVATE_PARTS = {'.git', '.tools', '.venv', 'node_modules', 'dist', 'dist-android', '.gradle', '.fuelscope', 'data', 'backups', '__pycache__', '.aws', '.secrets', '.ssh', '.tmp', '.pytest_cache', '.cache', '.vscode', '.idea', 'coverage', 'build', 'venv', 'logs', 'tmp', 'private', '.npm', 'signing', 'keystores', '.android', '.cxx', '.kotlin', '.mypy_cache', '.ruff_cache', 'temp', '.history', '.ds_store'}


def safe_path(name):
    path = PurePosixPath(name)
    lower = path.name.lower()
    if not name or '\\' in name or ':' in name or lower in {'.npmrc','.netrc','.pypirc','known_hosts','authorized_keys'}:
        return False
    if lower.endswith('.json') and name not in {
        'docs/access-token.openapi.json','docs/info-recipent.openapi.json','frontend/package.json',
        'frontend/package-lock.json','frontend/tsconfig.json','frontend/src/ukCoverage.json',
        'frontend/public/assets/brands/credits.json','frontend/public/assets/release.json'}:
        return False
    if lower.endswith('.gz') and name!='backend/itl1-2021.json.gz':
        return False
    if any(part.lower().startswith(('.env', 'id_')) and part!='.env.example' for part in path.parts):
        return False
    return not (path.is_absolute() or '..' in path.parts or any(p.lower() in PRIVATE_PARTS for p in path.parts)
                or (lower.startswith('.env') and lower != '.env.example')
                or lower.endswith(('~', '.swp', '.tmp', '.temp', '.orig', '.rej'))
                or re.search(r'(?:^|[._-])(?:signing|keystore|store|release|key)[._-]?(?:pass(?:word)?|pwd|secret)(?:[._-]|$)', lower)
                or re.search(r'\.(?:cer|p8|p7b|p7c|bks|pass|kdbx|db|sqlite3?|log|pem|key|p12|pfx|jks|jceks|keystore|pkcs12|apk|aab|idsig|zip|tgz|tar|7z|rar|ppk|der|crt|bak|dump|sql|csv|tsv|gpx|kml|pyc|tsbuildinfo|har|jsonl|db3)(?:[-.]|$)', lower)
                or re.search(r'^(?:key|keystore|signing|release-signing|local|gradle\.local)\.properties(?:\.|$)', lower)
                or lower.startswith(('token.', 'auth.', 'password', 'fuelscope-personal-', 'credentials', 'service-account', 'secrets', 'oauth-response', 'token-response', 'id_rsa', 'id_ed25519')))


def export(destination):
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    selected = [ROOT / n for n in names if n and safe_path(n)]
    if any(p.is_symlink() or any((ROOT/d).is_symlink() or getattr(ROOT/d,'is_junction',lambda:False)() for d in p.relative_to(ROOT).parents) or not p.is_file() or not p.resolve().is_relative_to(ROOT.resolve()) for p in selected):
        raise RuntimeError('Export refused: missing files, symlinks or paths outside the project.')
    # Refuse obvious accidentally populated configuration, even if tracked.
    from security_check import suspicious, known_local_secrets
    secrets = known_local_secrets(ROOT)
    files = [(p.relative_to(ROOT).as_posix(),p.read_bytes()) for p in selected]
    if any(data.startswith(b'SQLite format 3') or suspicious(data) or any(secret in data for secret in secrets) for _,data in files):
        raise RuntimeError('Export refused: review the source security check first.')
    with zipfile.ZipFile(destination, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
        for name,data in files:
            archive.writestr(name,data)
    print(f'Exported {len(selected)} source files. Local configuration, databases and tools excluded.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    export(parser.parse_args().destination)
