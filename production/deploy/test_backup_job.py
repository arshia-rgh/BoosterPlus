from datetime import datetime, timezone
import io
import json
from pathlib import Path
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import urllib.error

from backup_access import BackupAccessError, NoRedirect, classify, preflight, probe
from alert_text import TEHRAN
from backup_job import alerts, capture, capture_locked, due, job_lock, run_job
import state


class Response(io.BytesIO):
    status = 200


class AccessProbe(unittest.TestCase):
    def test_endpoint_policy_is_validated_before_sending_credentials(self):
        with patch('backup.policy', return_value=(None, None, {})), patch('pitr.validate', side_effect=ValueError('different destination')), patch('backup_access.probe') as contact:
            with self.assertRaisesRegex(ValueError, 'different destination'):
                preflight({'PITR_ENABLED': 'true'})
            contact.assert_not_called()

    def test_signed_read_only_bounded_request_with_session_token(self):
        requests = []
        class Client:
            def open(self, request, timeout):
                requests.append((request, timeout))
                return Response(b'<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"/>')
        probe('https://backup.example.net', 'private-backups', 'playora/archive',
              {'AWS_ACCESS_KEY_ID': 'fixture-key', 'AWS_SECRET_ACCESS_KEY': 'private-value',
               'AWS_DEFAULT_REGION': 'eu-west1', 'AWS_SESSION_TOKEN': 'private-token'},
              opener=Client(), at=datetime(2026, 11, 1, tzinfo=timezone.utc))
        request, timeout = requests[0]
        self.assertEqual(request.get_method(), 'GET')
        self.assertIsNone(request.data)
        self.assertEqual(timeout, 15)
        self.assertEqual(request.full_url, 'https://backup.example.net/private-backups?list-type=2&max-keys=1&prefix=playora%2Farchive%2F')
        self.assertIn('/20261101/eu-west1/s3/aws4_request', request.get_header('Authorization'))
        self.assertIn('x-amz-security-token', request.get_header('Authorization'))
        self.assertEqual(request.get_header('X-amz-security-token'), 'private-token')
        self.assertNotIn('private-value', repr(request.headers))
        self.assertIsNone(NoRedirect().redirect_request(request, None, 302, 'redirect', {}, 'https://other.example.net'))

    def test_errors_are_allowlisted_and_never_include_provider_details(self):
        for source, expected in [('ExpiredToken', 'backup_credentials_invalid'),
                                 ('InvalidAccessKeyId', 'backup_credentials_invalid'),
                                 ('InvalidToken', 'backup_credentials_invalid'),
                                 ('SignatureDoesNotMatch', 'backup_credentials_invalid'),
                                 ('AccessDenied', 'backup_access_denied'),
                                 ('RequestTimeTooSkewed', 'backup_clock_invalid')]:
            with self.subTest(source=source):
                body = ('<Error><Code>' + source + '</Code><Message>private-value</Message></Error>').encode()
                self.assertEqual(classify(403, body), expected)
                class Client:
                    def open(self, request, timeout):
                        raise urllib.error.HTTPError(request.full_url, 403, 'private-value', {}, io.BytesIO(body))
                with self.assertRaises(BackupAccessError) as error:
                    probe('https://backup.example.net', 'private-backups', 'archive',
                          {'AWS_ACCESS_KEY_ID': 'key', 'AWS_SECRET_ACCESS_KEY': 'private-value'}, opener=Client())
                self.assertEqual(str(error.exception), expected)
        self.assertEqual(classify(503, b'private-value'), 'backup_storage_unavailable')

    def test_network_invalid_xml_and_oversized_responses_fail_closed(self):
        for result in [b'invalid', b'<Error/>', b'x' * 65537, TimeoutError(), urllib.error.URLError('private-value')]:
            class Client:
                def open(self, request, timeout):
                    if isinstance(result, Exception):
                        raise result
                    return Response(result)
            with self.assertRaisesRegex(BackupAccessError, '^backup_storage_unavailable$'):
                probe('https://backup.example.net', 'private-backups', 'archive',
                      {'AWS_ACCESS_KEY_ID': 'key', 'AWS_SECRET_ACCESS_KEY': 'private-value'}, opener=Client())

    def test_rejects_unsafe_endpoint_and_header_injection(self):
        for endpoint in ['http://backup.example.net', 'https://user:password@backup.example.net',
                         'https://backup.example.net/path', 'https://backup.example.net?key=value']:
            with self.assertRaises(ValueError):
                probe(endpoint, 'private-backups', 'archive', {})
        with self.assertRaises(ValueError):
            probe('https://backup.example.net', 'private-backups', 'archive',
                  {'AWS_ACCESS_KEY_ID': 'key\nInjected: value', 'AWS_SECRET_ACCESS_KEY': 'private-value'})


class ScheduledBackup(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.ops = self.root / 'operations'
        self.ops.mkdir(mode=0o700)
        self.project = 'boosterplus-fixture'
        self.name = self.project + '-backup-job.json'
        self.manifest = {'DATA_DIRECTORY': str(self.root), 'DEPLOY_PROJECT': self.project, 'PITR_ENABLED': 'true'}
        self.previous = {'snapshot': 'a' * 64, 'tso': '123', 'commit': 'b' * 40, 'uploaded_at': 1, 'objects': 2}
        state.write(self.ops, self.name, {'project': self.project, 'state': 'uploaded', 'last_success': self.previous})

    def test_invalid_access_skips_all_work_preserves_success_and_warns_on_each_run(self):
        for code in ['backup_credentials_invalid', 'backup_access_denied', 'backup_storage_unavailable']:
            with patch('backup_job.capture') as work, patch('backup_job.preflight', side_effect=BackupAccessError(code)), patch('sys.stderr', new_callable=io.StringIO) as log:
                with self.assertRaises(RuntimeError):
                    run_job(self.manifest)
                work.assert_not_called()
                self.assertIn('WARNING', log.getvalue())
            report = json.loads((self.ops / self.name).read_text())
            self.assertEqual(report['state'], 'skipped')
            self.assertEqual(report['last_success'], self.previous)
            self.assertEqual(alerts(self.manifest), [code])
            self.assertFalse(report['cleanup_enabled'])

    def test_success_clears_warning_only_after_complete_capture(self):
        new = dict(self.previous, snapshot='c' * 64, uploaded_at=time.time())
        with patch('backup_job.preflight'), patch('backup_job.capture', return_value=new):
            result = run_job(self.manifest)
        self.assertEqual(result['last_success'], new)
        self.assertEqual(result['state'], 'uploaded')
        self.assertEqual(result['retention_days'], 15)
        self.assertEqual(alerts(self.manifest), [])
        self.assertFalse(result['cleanup_enabled'])

    def test_midrun_revocation_and_partial_capture_never_replace_last_success(self):
        for recheck in [None, BackupAccessError('backup_credentials_invalid')]:
            with patch('backup_job.preflight', side_effect=[None, recheck]), patch('backup_job.capture', side_effect=RuntimeError('private-value')), patch('sys.stderr', new_callable=io.StringIO) as log:
                with self.assertRaises(RuntimeError):
                    run_job(self.manifest)
                self.assertNotIn('private-value', log.getvalue())
            result = json.loads((self.ops / self.name).read_text())
            self.assertEqual(result['last_success'], self.previous)
            self.assertEqual(result['state'], 'failed')
            self.assertEqual(result['codes'], ['backup_credentials_invalid' if recheck else 'backup_job_failed'])

    def test_running_job_is_stale_only_after_the_unit_time_limit(self):
        for age, expected in ((4000, []), (6700, ['backup_job_failed'])):
            state.write(self.ops, self.name, {'project': self.project, 'state': 'running', 'codes': [],
                                              'last_success': dict(self.previous, uploaded_at=time.time() - age),
                                              'started_at': time.time() - age})
            self.assertEqual(alerts(self.manifest), expected)

    def test_age_is_judged_by_the_schedule_in_tehran(self):
        def at(day, hour, minute=0):
            return datetime(2026, 12, day, hour, minute, tzinfo=TEHRAN).timestamp()
        self.assertEqual(due(at(24, 4, 59)), at(23, 15))
        self.assertEqual(due(at(24, 5)), at(24, 3))
        self.assertEqual(due(at(24, 16, 59)), at(24, 3))
        self.assertEqual(due(at(24, 17)), at(24, 15))
        self.assertEqual(due(at(24, 0, 30)), at(23, 15))
        report = {'project': self.project, 'state': 'uploaded', 'codes': [], 'last_success': dict(self.previous, uploaded_at=at(24, 3, 55))}
        state.write(self.ops, self.name, report)
        for now, expected in ((at(24, 4), []), (at(24, 15, 30), []), (at(24, 16, 59), []), (at(24, 17, 1), ['backup_overdue'])):
            self.assertEqual(alerts(self.manifest, now), expected)
        # A failed run already says why, also while the next one is still working.
        state.write(self.ops, self.name, dict(report, state='failed', codes=['backup_storage_unavailable']))
        self.assertEqual(alerts(self.manifest, at(25, 12)), ['backup_storage_unavailable'])
        (self.ops / self.name).unlink()
        self.assertEqual(alerts(self.manifest), ['backup_unavailable'])
        self.assertEqual(alerts(dict(self.manifest, PITR_ENABLED='false')), [])

    def test_a_failure_stays_open_until_a_run_succeeds(self):
        state.write(self.ops, self.name, {'project': self.project, 'state': 'failed', 'codes': ['backup_job_failed'], 'last_success': self.previous})
        during = []
        def work(manifest):
            during.append(alerts(self.manifest))
            return dict(self.previous, uploaded_at=time.time())
        with patch('backup_job.preflight'):
            run_job(self.manifest, perform=work)
        self.assertEqual(during, [['backup_job_failed']])
        self.assertEqual(alerts(self.manifest), [])

    def test_a_killed_run_stays_reported_while_the_next_one_runs(self):
        state.write(self.ops, self.name, {'project': self.project, 'state': 'running', 'codes': [], 'started_at': time.time() - 7000, 'last_success': self.previous})
        during = []
        def perform(_):
            during.extend(alerts(self.manifest))
            return dict(self.previous, uploaded_at=time.time())
        run_job(self.manifest, perform=perform, check=lambda _: None)
        self.assertEqual(during, ['backup_job_failed'])
        self.assertEqual(alerts(self.manifest), [])

    def test_waits_for_other_work_and_then_says_so(self):
        self.manifest['BACKUP_JOB_RELEASE_COMMIT'] = 'b' * 40
        done = dict(self.previous, uploaded_at=time.time())
        with patch('pitr.validate'), patch('backup_job.preflight'), patch('backup_job.current', return_value={'release': {'commit': 'b' * 40}}), \
                patch('backup_job.images', return_value=self.manifest), patch('backup_job.capture_locked', return_value=done) as work:
            holder = state.locked(self.ops, self.project)
            holder.__enter__()
            with patch('backup_job.LOCK_WAIT', 0), patch('sys.stderr', new_callable=io.StringIO), self.assertRaises(RuntimeError):
                run_job(self.manifest)
            work.assert_not_called()
            self.assertEqual(alerts(self.manifest), ['backup_lock_busy'])
            threading.Timer(.5, holder.__exit__, (None, None, None)).start()
            self.assertEqual(run_job(self.manifest)['last_success'], done)

    def test_job_tells_telegram_by_itself_and_never_retries_the_backup(self):
        config = self.root / 'telegram.env'
        config.write_text('TELEGRAM_BOT_TOKEN=12345678:' + 'A' * 35 + '\nTELEGRAM_CHAT_ID=42\n')
        config.chmod(0o600)
        self.manifest['BACKUP_JOB_ALERT_ENV_FILE'] = str(config)
        with patch('backup_job.preflight'), patch('backup_job.capture', side_effect=RuntimeError('private-value')) as work, \
                patch('monitor.post') as post, patch('sys.stderr', new_callable=io.StringIO), self.assertRaises(RuntimeError):
            run_job(self.manifest)
        work.assert_called_once()
        post.assert_called_once()
        self.assertIn('The backup failed.', json.loads(post.call_args.args[1])['text'])

    def test_pitr_disabled_never_uses_cold_backup(self):
        with patch('backup_job.preflight'), patch('backup_job.capture') as work:
            with self.assertRaises(RuntimeError):
                run_job(dict(self.manifest, PITR_ENABLED='false'))
            work.assert_not_called()

    def test_job_lock_blocks_concurrent_runs_without_changing_receipt(self):
        before = (self.ops / self.name).read_bytes()
        with state.locked(self.ops, job_lock(self.project)), patch('backup_job.preflight') as check:
            with self.assertRaisesRegex(ValueError, 'lock'):
                run_job(self.manifest)
            check.assert_not_called()
        self.assertEqual((self.ops / self.name).read_bytes(), before)

    def test_notification_failure_is_visible_without_rewriting_backup_success(self):
        self.manifest['BACKUP_JOB_ALERT_ENV_FILE'] = 'fixture'
        with patch('backup_job.preflight'), patch('backup_job.capture', return_value=self.previous), patch('backup_job.read_env'), patch('backup_job.deliver', side_effect=OSError('private-value')):
            # A prior firing alert ensures this successful run sends resolution.
            state.write(self.ops, self.project + '-backup-job-alert.json', {'open': {'backup_credentials_invalid': {'since': 1, 'last': 1, 'told': 1, 'count': 0}}})
            with self.assertRaises(RuntimeError):
                run_job(self.manifest)
        self.assertEqual(alerts(self.manifest), ['backup_alert_delivery_failed'])
        result = json.loads((self.ops / self.name).read_text())
        self.assertEqual(result['last_success'], self.previous)
        self.assertEqual(result['state'], 'uploaded')

    def test_snapshot_refresh_and_media_capture_are_ordered(self):
        def upload(*args):
            state.write(self.ops, self.project + '-media-backup.json', dict(self.previous, uploaded_at=time.time(), project=self.project, state='media_sql_candidate'))
        with patch('pitr.perform_locked') as sql, patch('media_backup.capture_locked', side_effect=upload) as media:
            result = capture_locked(self.manifest, self.ops, {'release': {'commit': 'b' * 40}}, sql, media)
        self.assertEqual([call.args[1] for call in sql.call_args_list], ['pitr-status', 'pitr-snapshot'])
        media.assert_called_once_with(self.manifest, self.ops)
        self.assertEqual(result['snapshot'], self.previous['snapshot'])
        self.assertGreater(result['uploaded_at'], 1)

    def test_capture_holds_release_lock_and_refuses_stale_configuration(self):
        self.manifest['BACKUP_JOB_RELEASE_COMMIT'] = 'b' * 40
        def check_lock(*args):
            with self.assertRaisesRegex(ValueError, 'lock'):
                with state.locked(self.ops, self.project):
                    self.fail('Release lock was not held')
            return self.previous
        with patch('pitr.validate'), patch('backup_job.current', return_value={'release': {'commit': 'b' * 40}}), patch('backup_job.images', return_value=self.manifest), patch('backup_job.capture_locked', side_effect=check_lock) as work:
            self.assertEqual(capture(self.manifest), self.previous)
            work.assert_called_once()
            self.manifest['BACKUP_JOB_RELEASE_COMMIT'] = 'c' * 40
            with self.assertRaisesRegex(ValueError, 'active release'):
                capture(self.manifest)
            work.assert_called_once()

    def test_old_media_receipt_cannot_make_a_new_run_successful(self):
        state.write(self.ops, self.project + '-media-backup.json', dict(self.previous, project=self.project, state='media_sql_candidate'))
        with patch('pitr.perform_locked') as sql, patch('media_backup.capture_locked') as media:
            with self.assertRaisesRegex(ValueError, 'did not complete'):
                capture_locked(self.manifest, self.ops, {'release': {'commit': 'b' * 40}}, sql, media)


if __name__ == '__main__':
    unittest.main()
