"""Bounded S3 access probe; no objects are written and no provider text is logged."""
from datetime import datetime, timezone
import hashlib
import hmac
import re
import socket
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET


class BackupAccessError(RuntimeError):
    def __init__(self, code):
        self.code = code
        super().__init__(code)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def classify(status, body):
    """AccessDenied is not proof of expiry: it can mean a changed bucket policy."""
    try:
        code = ET.fromstring(body).findtext('Code', '')
    except ET.ParseError:
        code = ''
    if code in {'ExpiredToken', 'InvalidToken', 'InvalidAccessKeyId', 'SignatureDoesNotMatch', 'TokenRefreshRequired'}:
        return 'backup_credentials_invalid'
    if code in {'RequestTimeTooSkewed', 'RequestExpired'}:
        return 'backup_clock_invalid'
    if status in {401, 403}:
        return 'backup_access_denied'
    return 'backup_storage_unavailable'


def probe(endpoint, bucket, prefix, settings, *, opener=None, at=None):
    url = urllib.parse.urlsplit(endpoint)
    if (url.scheme != 'https' or not url.hostname or url.username or url.password
            or url.path not in {'', '/'} or url.query or url.fragment
            or not re.fullmatch(r'[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]', bucket)
            or not re.fullmatch(r'[A-Za-z0-9_/-]+', prefix)):
        raise ValueError('Backup probe requires a dedicated HTTPS bucket/prefix')
    region = settings.get('AWS_DEFAULT_REGION', 'us-east-1')
    key = settings.get('AWS_ACCESS_KEY_ID', '')
    secret = settings.get('AWS_SECRET_ACCESS_KEY', '')
    token = settings.get('AWS_SESSION_TOKEN', '')
    if not re.fullmatch(r'[a-z0-9-]{1,64}', region) or not key or not secret or any(c in key + secret + token for c in '\r\n'):
        raise ValueError('Backup probe requires valid private S3 configuration')
    instant = at or datetime.now(timezone.utc)
    stamp = instant.strftime('%Y%m%dT%H%M%SZ')
    day = stamp[:8]
    digest = hashlib.sha256(b'').hexdigest()
    headers = {'host': url.netloc, 'x-amz-content-sha256': digest, 'x-amz-date': stamp}
    if token:
        headers['x-amz-security-token'] = token
    names = ';'.join(sorted(headers))
    canonical_headers = ''.join(name + ':' + headers[name].strip() + '\n' for name in sorted(headers))
    query = urllib.parse.urlencode(sorted({'list-type': '2', 'max-keys': '1', 'prefix': prefix.rstrip('/') + '/'}.items()), quote_via=urllib.parse.quote)
    path = '/' + bucket
    canonical = '\n'.join(['GET', path, query, canonical_headers, names, digest])
    scope = day + '/' + region + '/s3/aws4_request'
    message = 'AWS4-HMAC-SHA256\n' + stamp + '\n' + scope + '\n' + hashlib.sha256(canonical.encode()).hexdigest()
    signing = ('AWS4' + secret).encode()
    for part in (day, region, 's3', 'aws4_request'):
        signing = hmac.new(signing, part.encode(), hashlib.sha256).digest()
    signature = hmac.new(signing, message.encode(), hashlib.sha256).hexdigest()
    headers['Authorization'] = 'AWS4-HMAC-SHA256 Credential=' + key + '/' + scope + ', SignedHeaders=' + names + ', Signature=' + signature
    request = urllib.request.Request(urllib.parse.urlunsplit(('https', url.netloc, path, query, '')), headers=headers)
    client = opener or urllib.request.build_opener(NoRedirect())
    try:
        with client.open(request, timeout=15) as response:
            body = response.read(65537)
            if response.status != 200 or len(body) > 65536:
                raise BackupAccessError('backup_storage_unavailable')
            try:
                root = ET.fromstring(body)
            except ET.ParseError:
                raise BackupAccessError('backup_storage_unavailable') from None
            if root.tag.rsplit('}', 1)[-1] != 'ListBucketResult':
                raise BackupAccessError('backup_storage_unavailable')
    except urllib.error.HTTPError as error:
        try:
            body = error.read(65536)
        finally:
            error.close()
        raise BackupAccessError(classify(error.code, body)) from None
    except (urllib.error.URLError, OSError, socket.timeout):
        raise BackupAccessError('backup_storage_unavailable') from None


def preflight(manifest):
    from backup import policy
    from manage import read_env
    _, _, archive = policy(manifest)
    if manifest.get('PITR_ENABLED') == 'true':
        from pitr import validate
        # Validate the SQL endpoint against the approved archive endpoint before
        # sending either identity. A typo must not redirect private credentials.
        validate(manifest)
    url = urllib.parse.urlsplit(archive['RESTIC_REPOSITORY'].removeprefix('s3:'))
    bucket, prefix = url.path.strip('/').split('/', 1)
    probe('https://' + url.netloc, bucket, prefix, archive)
    if manifest.get('PITR_ENABLED') == 'true':
        sql = urllib.parse.urlsplit(manifest['BR_STORAGE_URL'])
        endpoint = urllib.parse.parse_qs(sql.query)['endpoint'][0]
        probe(endpoint, sql.netloc, sql.path.strip('/'), read_env(manifest['PITR_ENV_FILE']))
