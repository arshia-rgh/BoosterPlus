import copy
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET

from backup_access import BackupAccessError
from backup_objects import SQLObjects
from backup_retention import coverage, execute, plan, qualification


class Response(io.BytesIO):
    status = 200


class SQLObjectRetention(unittest.TestCase):
    def client(self, opener=None):
        manifest = {'BR_STORAGE_URL': 's3://bucket/playora/sql?endpoint=https%3A%2F%2Fbackup.operator.org&region=eu-west1&provider=other'}
        with patch('pitr.validate'):
            return SQLObjects(manifest, {'AWS_ACCESS_KEY_ID': 'fixture-key', 'AWS_SECRET_ACCESS_KEY': 'fixture-secret', 'AWS_DEFAULT_REGION': 'eu-west1'}, opener)

    def test_listing_paginates_and_rejects_incomplete_or_out_of_scope_results(self):
        c = self.client()
        first = ET.fromstring('<ListBucketResult><Name>bucket</Name><Prefix>playora/sql/</Prefix><IsTruncated>true</IsTruncated><NextContinuationToken>next</NextContinuationToken><CommonPrefixes><Prefix>playora/sql/logs/</Prefix></CommonPrefixes></ListBucketResult>')
        last = ET.fromstring('<ListBucketResult><Name>bucket</Name><Prefix>playora/sql/</Prefix><IsTruncated>false</IsTruncated></ListBucketResult>')
        with patch.object(c, 'request', side_effect=[first, last]) as request:
            self.assertEqual(c.listing(c.prefix, delimiter=True), ['playora/sql/logs/'])
            self.assertEqual(request.call_args.args[1]['continuation-token'], 'next')
        for changed in ('<Wrong/>', ET.tostring(first, encoding='unicode').replace('playora/sql/logs/', 'other/'), ET.tostring(first, encoding='unicode').replace('<NextContinuationToken>next</NextContinuationToken>', '')):
            with patch.object(c, 'request', return_value=ET.fromstring(changed)), self.assertRaises(ValueError):
                c.listing(c.prefix, delimiter=True)
        with patch.object(c, 'request') as request, self.assertRaises(ValueError):
            c.listing('other/')
        request.assert_not_called()

    def test_delete_is_logical_bounded_and_requires_exact_snapshot_namespace(self):
        c = self.client()
        prefix = c.prefix + 'snapshot-20260101T000000-' + 'a' * 12 + '/'
        for unsafe in ('snapshot-20260101T000000-' + 'a' * 12 + '/', c.prefix + 'logs/', 'other/' + prefix):
            with patch.object(c, 'request') as request, self.assertRaises(ValueError):
                c.delete_snapshot(unsafe, [unsafe + 'object'])
            request.assert_not_called()
        def response(method, query, data):
            self.assertEqual((method, query), ('POST', {'delete': ''}))
            raw = data.decode()
            self.assertNotIn('VersionId', raw)
            root = ET.fromstring(data)
            keys = [n.text for n in root.findall('.//{*}Key')]
            self.assertLessEqual(len(keys), 1000)
            out = ET.Element('DeleteResult')
            for key in keys:
                ET.SubElement(ET.SubElement(out, 'Deleted'), 'Key').text = key
            return out
        with patch.object(c, 'request', side_effect=response) as request:
            c.delete_snapshot(prefix, [prefix + str(i) for i in range(1001)])
            self.assertEqual(request.call_count, 2)
        with patch.object(c, 'request', return_value=ET.fromstring('<DeleteResult><Error><Code>AccessDenied</Code></Error></DeleteResult>')), self.assertRaises(ValueError):
            c.delete_snapshot(prefix, [prefix + 'one'])

    def test_sigv4_signs_post_integrity_without_exposing_secret(self):
        requests = []
        class Client:
            def open(self, request, timeout):
                requests.append(request)
                return Response(b'<DeleteResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"/>')
        c = self.client(Client())
        self.assertEqual(c.request('POST', {'delete': ''}, b'<Delete/>').tag, 'DeleteResult')
        request = requests[0]
        self.assertIn('/eu-west1/s3/aws4_request', request.get_header('Authorization'))
        self.assertIn('content-md5', request.get_header('Authorization'))
        self.assertNotIn('fixture-secret', repr(vars(request)))
        self.assertEqual(request.full_url, 'https://backup.operator.org/bucket?delete=')
        class Broken:
            def open(self, request, timeout):
                return Response(b'<invalid')
        with self.assertRaises(BackupAccessError):
            self.client(Broken()).request('GET', {})


class CoherentHistory(unittest.TestCase):
    def setUp(self):
        self.at = 1800000000
        self.manifest = {'DEPLOY_PROJECT': 'boosterplus-fixture', 'BR_STORAGE_URL': 's3://bucket/playora/sql?endpoint=https%3A%2F%2Fbackup.operator.org'}
        self.snapshots, self.index = [], {'snapshots': {}}
        for number, days in enumerate((0, 1, 14, 15, 16, 40), 1):
            when = self.at - days * 86400 - 10
            identifier = format(number, '064x')
            full = (int(when * 1000) - 60000) << 18
            suffix = 'snapshot-' + datetime.fromtimestamp(when - 60, timezone.utc).strftime('%Y%m%dT%H%M%S') + '-' + format(number, '012x')
            base = self.manifest['BR_STORAGE_URL'].replace('/sql?', '/sql/' + suffix + '?')
            self.snapshots.append({'id': identifier, 'hostname': 'boosterplus-fixture', 'tags': ['playora-point-v1'], 'paths': ['/pki', '/capture', '/mail'], 'time': datetime.fromtimestamp(when, timezone.utc).isoformat()})
            self.index['snapshots'][identifier] = {'project': 'boosterplus-fixture', 'commit': 'a' * 40, 'tso': str(full + (50000 << 18)),
                'sql_base': {'state': 'sql_only', 'project': 'boosterplus-fixture', 'commit': 'a' * 40, 'storage': base, 'end_tso': str(full)},
                'log': {'start_tso': str(full - 1), 'checkpoint_tso': str(full + (50001 << 18))}}

    def test_fifteen_days_preserves_boundary_and_every_required_sql_base(self):
        selected = plan(self.manifest, self.snapshots, self.index, self.at)
        self.assertEqual(selected['keep'], [format(i, '064x') for i in (1, 2, 3, 4)])
        self.assertEqual(selected['remove'], [format(i, '064x') for i in (5, 6)])
        self.assertEqual(len(selected['sql_keep']), 4)
        self.assertEqual(selected['logs_before_tso'], int(self.index['snapshots'][format(4, '064x')]['sql_base']['end_tso']))

    def test_bad_history_fails_before_any_deletion(self):
        variants = []
        for mutation in ('future', 'foreign', 'unknown', 'duplicate'):
            rows = copy.deepcopy(self.snapshots)
            if mutation == 'future': rows[0]['time'] = datetime.fromtimestamp(self.at + 1, timezone.utc).isoformat()
            if mutation == 'foreign': rows[0]['hostname'] = 'boosterplus-other'
            if mutation == 'unknown': rows[0]['id'] = 'f' * 64
            if mutation == 'duplicate': rows.append(rows[0])
            variants.append(rows)
        for rows in variants:
            with self.assertRaises((ValueError, KeyError)):
                plan(self.manifest, rows, self.index, self.at)
        with self.assertRaises(ValueError):
            plan(self.manifest, self.snapshots, self.index, self.at + 2 * 86400)
        wrong = copy.deepcopy(next(iter(self.index['snapshots'].values())))
        wrong['sql_base']['storage'] = wrong['sql_base']['storage'].replace('/playora/sql/', '/other/')
        with self.assertRaises(ValueError):
            coverage(self.manifest, wrong)

    def test_unqualified_restore_stops_before_contacting_storage(self):
        with patch('backup_retention.validate'), patch('backup_retention.qualification', side_effect=ValueError('restore missing')), patch('backup_retention.preflight') as probe, patch('backup_retention.restic') as repo:
            with self.assertRaisesRegex(ValueError, 'restore missing'):
                execute(self.manifest, apply=True)
            probe.assert_not_called()
            repo.assert_not_called()
        with tempfile.TemporaryDirectory() as temp:
            p = Path(temp) / 'proof.json'
            p.write_text('{}')
            p.chmod(0o644)
            with self.assertRaisesRegex(ValueError, 'private'):
                qualification(dict(self.manifest, BACKUP_RETENTION_QUALIFIED_FILE=str(p)))

    def test_apply_orders_repository_checks_before_sql_cleanup_and_dry_run_never_deletes(self):
        for mode in ('dry', 'apply', 'check-fails', 'repository-drift', 'log-locked'):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                (root / 'operations').mkdir(mode=0o700)
                base = copy.deepcopy(self.index['snapshots'][format(1, '064x')]['sql_base'])
                (root / 'operations/boosterplus-fixture-sql-snapshot.json').write_text(json.dumps(base))
                manifest = dict(self.manifest, DATA_DIRECTORY=str(root), BACKUP_JOB_RELEASE_COMMIT='a' * 40, PITR_ENV_FILE='/private/sql.env')
                calls = []
                def repo(manifest, args):
                    calls.append(args)
                    if args[0] == 'snapshots':
                        rows = self.snapshots if len(calls) == 1 or mode == 'repository-drift' else self.snapshots[:4]
                        return json.dumps(rows)
                    if args[0] == 'check' and mode == 'check-fails':
                        raise RuntimeError('integrity failure')
                    return ''
                def sql(manifest, args, **kwargs):
                    calls.append(args)
                    self.assertEqual(kwargs.get('timeout'), 9000)
                    self.assertIn('--metadata-download-batch-size=3', args)
                    if mode == 'log-locked':
                        raise RuntimeError('truncating.lock is held')
                class Objects:
                    prefix = 'playora/sql/'
                    def listing(self, prefix, delimiter=False):
                        return ['playora/sql/snapshot-20250101T000000-' + 'f' * 12 + '/'] if delimiter else [prefix + 'data']
                    def delete_snapshot(self, prefix, keys):
                        calls.append(['delete-sql', prefix])
                with patch('backup_retention.validate'), patch('backup_retention.qualification'), patch('backup_retention.preflight'), patch('backup_retention.current', return_value={'release': {'commit': 'a' * 40}}), patch('backup_retention.read_index', side_effect=lambda *_: copy.deepcopy(self.index)), patch('backup_retention.read_env', return_value={}), patch('backup_retention.SQLObjects', return_value=Objects()), patch('backup_retention.restic', side_effect=repo), patch('backup_retention.time.time', return_value=self.at), patch('backup_retention.run', side_effect=sql):
                    if mode in ('check-fails', 'repository-drift', 'log-locked'):
                        with self.assertRaises((RuntimeError, ValueError)):
                            execute(manifest, apply=True)
                    else:
                        result = execute(manifest, apply=mode == 'apply')
                        self.assertEqual(result['state'], 'complete' if mode == 'apply' else 'planned')
                if mode == 'apply':
                    self.assertEqual(calls[-1][0], 'delete-sql')
                    self.assertIn('--yes', calls[-2])
                    removed = next(c for c in calls if c[0] == 'forget')[1:]
                    self.assertEqual(removed, [format(i, '064x') for i in (5, 6)])
                    self.assertEqual(calls.index(['unlock']) + 1, calls.index(['check']))
                else:
                    self.assertFalse(any(c[0] == 'delete-sql' or '--yes' in c for c in calls))
                if mode in ('dry', 'log-locked'):
                    self.assertNotIn(['unlock'], calls)
                if mode in ('dry', 'check-fails', 'log-locked'):
                    self.assertFalse(any(c[0] in ('forget', 'prune') for c in calls))


if __name__ == '__main__':
    unittest.main()
