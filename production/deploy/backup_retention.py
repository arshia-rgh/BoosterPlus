"""Coordinated 15-day retention, enabled only after a recorded isolated restore."""
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.parse import urlsplit

from artifacts import bounded
from backup import SNAPSHOT, restic
from backup_access import preflight
from backup_objects import SQLObjects
from manage import read_env, run
from pitr import command, location, validate
from release import current
import state

DAYS = 15
LIMIT = 5000
# The storage blocks this server for about 10 minutes after a burst of requests (#931), so BR reads and deletes with 3 workers, not 128.
LOG_WORKERS = 3
# At that pace the first real pass (19,665 index files, about 4 requests each) needs about 95 minutes.
LOG_TIMEOUT = 9000


def repository_hash(manifest):
    settings = read_env(manifest['BACKUP_ENV_FILE'])
    return hashlib.sha256((settings['RESTIC_REPOSITORY'] + '\n' + manifest['BR_STORAGE_URL']).encode()).hexdigest()


def coverage(manifest, value):
    if value.get('project') != manifest['DEPLOY_PROJECT'] or not re.fullmatch(r'[a-f0-9]{40}', value.get('commit', '')):
        raise ValueError('Retention coverage belongs to another project/release')
    base = value['sql_base']
    source, target = urlsplit(manifest['BR_STORAGE_URL']), urlsplit(base['storage'])
    suffix = target.path.removeprefix(source.path + '/')
    if ((source.scheme, source.netloc, source.query, '') != (target.scheme, target.netloc, target.query, target.fragment)
            or not target.path.startswith(source.path + '/') or not re.fullmatch(r'snapshot-[0-9]{8}T[0-9]{6}-[a-f0-9]{12}', suffix)
            or base.get('state') != 'sql_only' or base.get('project') != value['project'] or base.get('commit') != value['commit']):
        raise ValueError('Retention SQL base left its exact source namespace')
    values = [value['log']['start_tso'], base['end_tso'], value['tso'], value['log']['checkpoint_tso']]
    if any(not isinstance(v, str) or not v.isascii() or not v.isdigit() or not 0 < int(v) < 2 ** 64 for v in values):
        raise ValueError('Retention requires exact SQL coverage checkpoints')
    if sorted(map(int, values)) != list(map(int, values)):
        raise ValueError('Retention SQL log/base coverage is incomplete')
    return target.path.strip('/') + '/', int(base['end_tso'])


def index_name(manifest):
    return manifest['DEPLOY_PROJECT'] + '-retention-index.json'


def read_index(manifest, root):
    path = root / index_name(manifest)
    result = json.loads(bounded(path, 16 << 20)) if path.exists() else {'repository': repository_hash(manifest), 'snapshots': {}}
    if result.get('repository') != repository_hash(manifest) or not isinstance(result.get('snapshots'), dict) or len(result['snapshots']) > LIMIT:
        raise ValueError('Retention index destination or size mismatch')
    return result


def remember(manifest, root, snapshot, evidence):
    """Cache authenticated archive coverage at successful capture under the lock."""
    if not SNAPSHOT.fullmatch(snapshot):
        raise ValueError('Invalid archive identity')
    coverage(manifest, evidence)
    index = read_index(manifest, root)
    if snapshot in index['snapshots'] and index['snapshots'][snapshot] != evidence:
        raise ValueError('Archive coverage cannot be replaced')
    index['snapshots'][snapshot] = evidence
    if len(index['snapshots']) > LIMIT:
        raise ValueError('Retention index exceeded its budget')
    state.write(root, index_name(manifest), index)


def qualification(manifest):
    path = Path(manifest['BACKUP_RETENTION_QUALIFIED_FILE'])
    if not path.is_absolute() or path.stat().st_mode & 0o077:
        raise ValueError('Retention requires a private explicit restore-qualification record')
    proof = json.loads(bounded(path))
    report = Path(proof['report_path'])
    raw = bounded(report)
    restored = json.loads(raw)
    if (proof.get('project') != manifest['DEPLOY_PROJECT'] or proof.get('repository') != repository_hash(manifest)
            or hashlib.sha256(raw).hexdigest() != proof.get('report_sha256')
            or restored.get('state') != 'data_restored_quarantined' or not restored.get('quarantined')
            or restored.get('source_project') != manifest['DEPLOY_PROJECT']
            or restored.get('snapshot') != proof.get('snapshot') or not SNAPSHOT.fullmatch(proof.get('snapshot', ''))):
        raise ValueError('Retention is blocked until the exact isolated restore passes')
    return proof


def plan(manifest, snapshots, index, at):
    if not isinstance(snapshots, list) or not 2 <= len(snapshots) <= LIMIT:
        raise ValueError('Retention requires at least two complete archives within its budget')
    rows = []
    for item in snapshots:
        identifier = item.get('id', '')
        if (not SNAPSHOT.fullmatch(identifier) or item.get('hostname') != manifest['DEPLOY_PROJECT']
                or item.get('tags') != ['playora-point-v1'] or sorted(item.get('paths', [])) != ['/capture', '/mail', '/pki']):
            raise ValueError('Unexpected archive in the dedicated repository; inspect before retention')
        when = datetime.fromisoformat(item['time'].replace('Z', '+00:00'))
        if when.tzinfo is None or not 0 <= at - when.timestamp():
            raise ValueError('Archive timestamp is missing or in the future')
        evidence = index['snapshots'][identifier]
        prefix, full = coverage(manifest, evidence)
        point_at = int(evidence['tso']) / (2 ** 18 * 1000)
        if not 0 <= when.timestamp() - point_at <= 3600:
            raise ValueError('Archive timestamp does not match its recovery point')
        rows.append((when.timestamp(), identifier, prefix, full))
    if len({row[1] for row in rows}) != len(rows):
        raise ValueError('Duplicate archive IDs')
    rows.sort(reverse=True)
    if at - rows[0][0] > 86400:
        raise ValueError('Skip retention while recent backups are missing')
    cutoff = at - DAYS * 86400
    keep = {row[1] for row in rows if row[0] >= cutoff} | {row[1] for row in rows[:2]}
    older = [row for row in rows if row[0] < cutoff]
    if older:
        keep.add(older[0][1])  # Preserve the recovery point spanning the boundary.
    retained = [row for row in rows if row[1] in keep]
    return {'keep': sorted(keep), 'remove': sorted(row[1] for row in rows if row[1] not in keep),
            'sql_keep': sorted({row[2] for row in retained}), 'logs_before_tso': min(row[3] for row in retained), 'cutoff': cutoff}


def execute(manifest, *, apply=False):
    validate(manifest)
    qualification(manifest)
    project = manifest['DEPLOY_PROJECT']
    with state.locked(Path(manifest['DATA_DIRECTORY']) / 'operations', project) as root:
        if state.pending(root, project) or current(manifest)['release']['commit'] != manifest['BACKUP_JOB_RELEASE_COMMIT']:
            raise ValueError('Retention cannot overlap release or configuration drift')
        preflight(manifest)
        snapshots = json.loads(restic(manifest, ['snapshots', '--json']))
        index = read_index(manifest, root)
        missing = [item['id'] for item in snapshots if item.get('id') not in index['snapshots']]
        if len(missing) > 64:
            raise ValueError('Rebuild the missing archive index before enabling retention')
        for identifier in missing:
            if not SNAPSHOT.fullmatch(identifier):
                raise ValueError('Invalid archive identity')
            raw = restic(manifest, ['dump', identifier, '/capture/coverage.json'])
            if len(raw) > 65536:
                raise ValueError('Archive coverage exceeded its budget')
            remember(manifest, root, identifier, json.loads(raw))
        index = read_index(manifest, root)
        selected = plan(manifest, snapshots, index, time.time())
        # The latest completed base may precede its first media archive.
        latest = json.loads(bounded(root / (project + '-sql-snapshot.json')))
        point = dict(project=project, commit=latest['commit'], sql_base=latest, tso=latest['end_tso'],
                     log={'start_tso': latest['end_tso'], 'checkpoint_tso': latest['end_tso']})
        prefix, full = coverage(manifest, point)
        selected['sql_keep'] = sorted(set(selected['sql_keep']) | {prefix})
        selected['logs_before_tso'] = min(selected['logs_before_tso'], full)
        storage = SQLObjects(manifest, read_env(manifest['PITR_ENV_FILE']))
        obsolete = {}
        for prefix in storage.listing(storage.prefix, delimiter=True):
            name = prefix.removeprefix(storage.prefix)
            match = re.fullmatch(r'snapshot-([0-9]{8}T[0-9]{6})-[a-f0-9]{12}/', name)
            if not match or prefix in selected['sql_keep']:
                continue
            created = datetime.strptime(match[1], '%Y%m%dT%H%M%S').replace(tzinfo=timezone.utc).timestamp()
            if created < selected['cutoff']:
                obsolete[prefix] = storage.listing(prefix)
        report = dict(project=project, state='planned', retention_days=DAYS, at=time.time(),
                      retained=len(selected['keep']), removed=0, obsolete_sql_prefixes=len(obsolete),
                      permanent_version_deletion=False, plan=selected)
        state.write(root, project + '-retention.json', report)
        truncate = ['log', 'truncate', '--storage=' + location(manifest, 'logs'), '--until=' + str(selected['logs_before_tso']),
                    '--metadata-download-batch-size=' + str(LOG_WORKERS)]
        # Review the vendor's own log cleanup plan before any destructive action.
        run(manifest, command(truncate + ['--dry-run']), capture=True, timeout=LOG_TIMEOUT)
        if not apply:
            return report
        # check needs the only lock; plain unlock removes only locks not refreshed for 30 minutes.
        restic(manifest, ['unlock'])
        restic(manifest, ['check'])
        for offset in range(0, len(selected['remove']), 100):
            restic(manifest, ['forget', *selected['remove'][offset:offset + 100]])
        remaining = json.loads(restic(manifest, ['snapshots', '--json']))
        if {row['id'] for row in remaining} != set(selected['keep']):
            raise ValueError('Repository changed during retention; SQL cleanup refused')
        if selected['remove']:
            restic(manifest, ['prune', '--max-repack-size=0'])
            restic(manifest, ['check'])
        run(manifest, command(truncate + ['--yes']), capture=True, timeout=LOG_TIMEOUT)
        for prefix, keys in obsolete.items():
            storage.delete_snapshot(prefix, keys)
        index['snapshots'] = {key: value for key, value in index['snapshots'].items() if key in selected['keep']}
        state.write(root, index_name(manifest), index)
        report.update(state='complete', removed=len(selected['remove']), finished_at=time.time())
        state.write(root, project + '-retention.json', report)
        return report
