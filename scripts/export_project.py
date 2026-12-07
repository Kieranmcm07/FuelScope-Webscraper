#!/usr/bin/env python3
"""Export reviewed, Git-tracked source only. Never zip the working directory."""
import argparse
from pathlib import Path, PurePosixPath
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
PRIVATE_PARTS = {'.git', '.tools', '.venv', 'node_modules', 'dist', 'data', 'backups', '__pycache__', '.aws', '.secrets'}


def safe_path(name):
    path = PurePosixPath(name)
    lower = path.name.lower()
    return not (path.is_absolute() or '..' in path.parts or any(p.lower() in PRIVATE_PARTS for p in path.parts)
                or (lower.startswith('.env') and lower != '.env.example')
                or re.search(r'\.(?:db|sqlite3?|log|pem|key|p12|pfx|zip)(?:[-.]|$)', lower)
                or lower.startswith(('credentials', 'service-account', 'secrets', 'oauth-response', 'token-response', 'id_rsa', 'id_ed25519')))


def export(destination):
    names = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    selected = [ROOT / n for n in names if n and safe_path(n)]
    if any(p.is_symlink() or not p.is_file() or not p.resolve().is_relative_to(ROOT.resolve()) for p in selected):
        raise RuntimeError('Export refused: missing files, symlinks or paths outside the project.')
    # Refuse obvious accidentally populated configuration, even if tracked.
    from security_check import suspicious, known_local_secrets
    secrets = known_local_secrets(ROOT)
    if any(suspicious(data) or any(secret in data for secret in secrets) for p in selected for data in [p.read_bytes()]):
        raise RuntimeError('Export refused: review the source security check first.')
    with zipfile.ZipFile(destination, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
        for path in selected:
            archive.write(path, path.relative_to(ROOT).as_posix())
    print(f'Exported {len(selected)} source files. Local configuration, databases and tools excluded.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    export(parser.parse_args().destination)
