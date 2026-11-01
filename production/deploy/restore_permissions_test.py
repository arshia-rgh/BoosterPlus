"""Opt-in native offline regression for private restore-directory permissions.

Run on the qualification server as UID1000, with a new private evidence path.
This never connects to S3, reads production secrets or starts application services.
"""
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
from unittest.mock import patch

import backup
from provision import private_write


def main(directory):
    root = Path(directory)
    if os.getuid() != 1000 or not root.is_absolute() or root.exists() or root.is_symlink() or not root.parent.is_dir():
        raise ValueError('Use a new absolute fixture directory as UID1000')
    os.umask(0o077)
    root.mkdir(mode=0o700)
    source, repository = root / 'source', root / 'repository'
    for path in (source, repository):
        path.mkdir(mode=0o700)
    payload = 'PLAYORA disposable restore-permission fixture\n'
    private_write(source / 'record.txt', payload)
    password = root / 'password'
    private_write(password, secrets.token_hex(32) + '\n')
    config = root / 'fixture.env'
    settings = {'RESTIC_REPOSITORY': '/repository', 'RESTIC_PASSWORD_FILE': '/recovery/password'}
    private_write(config, ''.join(key + '=' + value + '\n' for key, value in settings.items()))
    base = ['docker', 'run', '--rm', '--network=none', '--read-only', '--cap-drop=ALL',
            '--security-opt=no-new-privileges:true', '--memory=256m', '--cpus=1', '--pids-limit=64',
            '--user=1000:1000', '--env-file', str(config), '--tmpfs=/tmp:size=32m,noexec,nosuid,uid=1000,gid=1000',
            '--mount', 'type=bind,src=' + str(password) + ',dst=/recovery/password,readonly',
            '--mount', 'type=bind,src=' + str(repository) + ',dst=/repository',
            '--mount', 'type=bind,src=' + str(source) + ',dst=/source,readonly', backup.IMAGE, '--no-cache']
    for number, arguments in enumerate((['init'], ['backup', '--json', '/source'])):
        result = subprocess.run(base + arguments, capture_output=True, text=True, timeout=90)
        private_write(root / ('prepare-%d.json' % number), json.dumps({'exit': result.returncode, 'stdout': result.stdout, 'stderr': result.stderr}))
        if result.returncode:
            raise RuntimeError('Native fixture preparation failed; inspect retained evidence')
    identifier = backup.snapshot_id(result.stdout)
    expected_policy = (config, password, settings)
    outcomes = {}
    for legacy in (True, False):
        name = 'without-write-dac' if legacy else 'with-write-dac'
        target = root / name
        target.mkdir(mode=0o700)
        observed = []

        def runner(command, **kwargs):
            # Exercise the production wrapper against a local encrypted fixture,
            # with networking explicitly disabled and the repository read-only.
            command = command[:3] + ['--network=none'] + command[3:]
            if legacy:
                command = [value for value in command if value != '--cap-add=DAC_OVERRIDE']
            result = subprocess.run(command, **dict(kwargs, timeout=90))
            observed.append(result)
            private_write(root / (name + '.json'), json.dumps({'exit': result.returncode, 'stdout': result.stdout, 'stderr': result.stderr}))
            return result

        failed = False
        with patch('backup.policy', return_value=expected_policy):
            try:
                backup.restic({}, ['--no-lock', 'restore', identifier, '--target', '/restore', '--verify'],
                              [(repository, '/repository', False), (target, '/restore', True)], runner=runner)
            except RuntimeError:
                failed = True
        if legacy:
            if not failed or not observed or 'permission denied' not in observed[0].stderr.lower():
                raise RuntimeError('The native regression did not reproduce the original failure')
        else:
            restored = target / 'source/record.txt'
            if failed or restored.read_text() != payload or restored.stat().st_uid != 1000 or restored.stat().st_mode & 0o077:
                raise RuntimeError('Private-file contents or ownership were not restored')
            # The deployment operator must still be able to prepare a fresh
            # isolated installation beneath the target after extraction.
            (target / 'next-stage').mkdir(mode=0o700)
        outcomes[name] = {'expected_failure': legacy, 'observed_failure': failed}
    private_write(root / 'result.json', json.dumps({'passed': True, 'network': 'none', 'production_data_used': False, 'outcomes': outcomes}, indent=2))
    print('Native private-directory failure reproduced; fixed encrypted restore preserves content, ownership and operator access')


if __name__ == '__main__':
    main(sys.argv[1])
