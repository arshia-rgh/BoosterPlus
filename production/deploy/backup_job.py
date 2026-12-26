"""Scheduled online SQL/media capture. Never starts PITR or pauses the website."""
from datetime import datetime, timedelta
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

from alert_text import TEHRAN
from artifacts import bounded
from backup_access import BackupAccessError, preflight
from backup_retention import DAYS
from manage import read_env
from monitor import deliver, notify
from release import current, images
import state

CODES = {'backup_credentials_invalid', 'backup_access_denied', 'backup_clock_invalid',
         'backup_storage_unavailable', 'backup_job_failed', 'backup_configuration_invalid',
         'backup_alert_delivery_failed', 'backup_lock_busy'}
# Owner's schedule, 23 December 2026 (Tehran). A run ends within the unit's 110 minutes.
HOURS = (3, 15)
GRACE = 7200
LOCK_WAIT = 600  # a release or a certificate renewal is over by then


def capture(manifest):
    from pitr import perform_locked as sql, validate
    from media_backup import capture_locked as media
    validate(manifest)
    project = manifest['DEPLOY_PROJECT']
    with state.locked(Path(manifest['DATA_DIRECTORY']) / 'operations', project, wait=LOCK_WAIT) as root:
        if state.pending(root, project):
            raise ValueError('Resolve the interrupted release before backup')
        release = current(manifest)
        if not release or manifest.get('BACKUP_JOB_RELEASE_COMMIT') != release['release']['commit']:
            raise ValueError('Refresh the backup job configuration for the exact active release')
        manifest = images(manifest, release['release'])
        return capture_locked(manifest, root, release, sql, media)


def capture_locked(manifest, root, release, sql, media):
    # A full base refreshes once it is 24 hours old, and after a signed release.
    # Continuous SQL logs must already be activated and healthy by an operator.
    sql(manifest, 'pitr-status', root)
    project = manifest['DEPLOY_PROJECT']
    path = root / (project + '-sql-snapshot.json')
    refresh = True
    if path.exists():
        base = json.loads(bounded(path))
        stamp = datetime.fromisoformat(base['completed_at'])
        refresh = (stamp.tzinfo is None or base.get('project') != project or base.get('state') != 'sql_only'
                   or base.get('commit') != release['release']['commit']
                   or not 0 <= time.time() - stamp.timestamp() < 86400)
    if refresh:
        sql(manifest, 'pitr-snapshot', root)
    started = time.time()
    media(manifest, root)
    receipt = json.loads(bounded(root / (project + '-media-backup.json')))
    if (receipt.get('project') != project or receipt.get('state') != 'media_sql_candidate'
            or receipt.get('commit') != release['release']['commit']
            or not isinstance(receipt.get('uploaded_at'), (int, float))
            or not started <= receipt['uploaded_at'] <= time.time()):
        raise ValueError('The combined SQL/media capture did not complete')
    return {key: receipt[key] for key in ('snapshot', 'tso', 'commit', 'uploaded_at', 'objects')}


def run_job(manifest, *, perform=None, check=None):
    perform = perform or capture
    check = check or preflight
    project = manifest['DEPLOY_PROJECT']
    # Separate outer lock serializes scheduled invocations without recursively
    # taking the deployment lock used by each existing SQL/media operation.
    with state.locked(Path(manifest['DATA_DIRECTORY']) / 'operations', job_lock(project)) as root:
        filename = project + '-backup-job.json'
        previous = json.loads(bounded(root / filename)) if (root / filename).exists() else {}
        report = {'project': project, 'state': 'running', 'started_at': time.time(),
                  'last_success': previous.get('last_success'),
                  # Still true until this run succeeds. A run that was killed left no reason.
                  'codes': previous.get('codes') or (['backup_job_failed'] if previous.get('state') == 'running' else []),
                  'retention_days': DAYS, 'cleanup_enabled': manifest.get('BACKUP_RETENTION_ENABLED') == 'true'}
        state.write(root, filename, report)
        try:
            if manifest.get('PITR_ENABLED') != 'true':
                raise ValueError('Configure and qualify online backups before scheduling')
            check(manifest)  # Actual access, not a calendar-based expiry reminder.
            report['last_success'] = perform(manifest)
            report.update(state='uploaded', codes=[])
        except BackupAccessError as error:
            report.update(state='skipped', codes=[error.code])
        except state.Busy:
            report.update(state='failed', codes=['backup_lock_busy'])
        except (ValueError, KeyError, OSError, RuntimeError, subprocess.SubprocessError):
            # Credentials can be revoked while a capture is already running.
            # Stop, retain the old success, and classify with a fresh read only.
            code = 'backup_job_failed'
            try:
                check(manifest)
            except BackupAccessError as error:
                code = error.code
            except (ValueError, KeyError, OSError, RuntimeError, subprocess.SubprocessError):
                code = 'backup_configuration_invalid'
            report.update(state='failed', codes=[code])
        report['finished_at'] = time.time()
        state.write(root, filename, report)
        alert_file = manifest.get('BACKUP_JOB_ALERT_ENV_FILE', '')
        if alert_file:
            try:
                read_env(alert_file)
                notify(root, project + '-backup-job', report['codes'],
                       lambda event: deliver(alert_file, event), time.time(), confirm=0)
            except (ValueError, KeyError, OSError, RuntimeError):
                report['codes'].append('backup_alert_delivery_failed')
                state.write(root, filename, report)
        # Do not log exceptions, URLs, S3 response bodies, keys or object names.
        if report['codes']:
            print('WARNING: PLAYORA backup attention required: ' + ', '.join(report['codes'])
                  + '. Inspect the private job report. Previous archives are unchanged.', file=sys.stderr)
            raise RuntimeError('Backup job needs operator attention; inspect the recorded upload and alert status')
        print('Encrypted SQL/media archive uploaded; restore qualification and cleanup are separate')
        return report


def job_lock(project):
    return 'boosterplus-job-' + hashlib.sha256(project.encode()).hexdigest()[:32]


def due(at):
    """Start of the newest scheduled backup that must be finished by now."""
    latest = datetime.fromtimestamp(at - GRACE, TEHRAN)
    slots = [latest.replace(hour=hour, minute=0, second=0, microsecond=0) for hour in HOURS]
    slots.insert(0, slots[-1] - timedelta(days=1))
    return max(slot for slot in slots if slot <= latest).timestamp()


def alerts(manifest, at=None):
    at = at or time.time()
    path = Path(manifest['DATA_DIRECTORY']) / 'operations' / (manifest['DEPLOY_PROJECT'] + '-backup-job.json')
    if not path.exists():
        return ['backup_unavailable'] if manifest.get('PITR_ENABLED') == 'true' else []
    try:
        report = json.loads(bounded(path))
        if report.get('project') != manifest['DEPLOY_PROJECT']:
            return ['backup_job_failed']
        codes = report.get('codes', [])
        if not isinstance(codes, list) or any(not isinstance(code, str) or code not in CODES for code in codes):
            return ['backup_job_failed']
        # Matches the unit's 110-minute TimeoutStartSec: a slow but healthy run is not stale.
        if report.get('state') == 'running' and at - report['started_at'] > 6600:
            return sorted(set(codes + ['backup_job_failed']))
        # A failed run says why; without one, the timer may have stopped.
        if not codes and (report.get('last_success') or {}).get('uploaded_at', 0) < due(at):
            return ['backup_overdue']
        return sorted(set(codes))
    except (ValueError, KeyError, OSError, TypeError, AttributeError):
        return ['backup_job_failed']
