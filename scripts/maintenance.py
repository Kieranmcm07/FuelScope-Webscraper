"""Windows operator menu. No private configuration or stored login credentials."""
import os
import re
import subprocess

UPDATE = 'sudo python3 scripts/update_oracle.py'
HEALTH = 'sudo python3 scripts/server_health.py'
OPTIONS = {
    '1': ('Quick backend update', UPDATE+' --quick', 'Build and switch, brief downtime'),
    '2': ('Server health', HEALTH, ''),
    '3': ('GitHub sync to Oracle', 'git pull --ff-only --quiet >/dev/null 2>&1 && echo Synced', 'Fast-forward checkout only, no restart or push'),
    '4': ('Full backend update', UPDATE, 'Brief downtime, observes normal collection for up to 11 minutes'),
    '5': ('Recover stopped backend', UPDATE+' --recover', 'Start existing container only, no rebuild'),
    '6': ('Diagnostics and rollback inventory', UPDATE+' --inventory; '+HEALTH, ''),
    '7': ('Storage, backups and release images', UPDATE+' --inventory', ''),
    '8': ('Preview outdated backup and release cleanup', UPDATE+' --backup-retention-report', ''),
    '9': ('Apply reviewed cleanup', UPDATE+' --prune-backups', 'Deletes eligible obsolete items only after DELETE confirmation, no restart'),
}


def command(host, folder, choice):
    if not re.fullmatch(r'(?:[\w.-]+@)?[A-Za-z0-9][\w.-]*',host) or host.startswith('-'):
        raise ValueError('Use an OpenSSH host alias or user@host.')
    if not re.fullmatch(r'/?[\w.][\w./-]*',folder) or '..' in folder.split('/'):
        raise ValueError('Use the checkout path without spaces, relative to home or absolute.')
    return ['ssh','-t','-o','StrictHostKeyChecking=yes',host,
            'cd -- '+folder+' && ( '+OPTIONS[choice][1]+' )']


def main():
    host = os.getenv('FUELSCOPE_SSH_HOST') or input('Existing trusted SSH alias or user@host: ').strip()
    folder = os.getenv('FUELSCOPE_SSH_DIR') or input('Oracle checkout directory (relative to home or absolute): ').strip()
    while True:
        print('\nFuelScope Oracle maintenance | 0 Exit')
        for key,(title,_,effect) in OPTIONS.items():
            print(key, title, '-',effect+' | confirm' if effect else 'Read only, no downtime')
        choice=input('Choose a number: ').strip()
        if choice=='0':
            return
        if choice not in OPTIONS:
            continue
        if OPTIONS[choice][2] and input('Type YES to continue: ')!='YES':
            continue
        try:
            code=subprocess.run(command(host,folder,choice)).returncode
            if code:
                print('Review warnings above. Command returned',code)
        except (OSError,ValueError):
            print('Check your SSH installation, trusted host and directory.')


if __name__=='__main__':
    main()
