"""Bounded, signed S3 listing and logical deletion for qualified SQL retention."""
from datetime import datetime, timezone
import base64
import hashlib
import hmac
import re
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

from backup_access import BackupAccessError, NoRedirect, classify


class SQLObjects:
    def __init__(self, manifest, settings, opener=None):
        from pitr import validate
        validate(manifest)
        sql = urllib.parse.urlsplit(manifest['BR_STORAGE_URL'])
        self.endpoint = urllib.parse.urlsplit(urllib.parse.parse_qs(sql.query)['endpoint'][0])
        self.bucket = sql.netloc
        self.prefix = sql.path.strip('/') + '/'
        self.settings = settings
        self.client = opener or urllib.request.build_opener(NoRedirect())

    def request(self, method, query, data=b''):
        now = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        day = now[:8]
        region = self.settings.get('AWS_DEFAULT_REGION', 'us-east-1')
        key = self.settings['AWS_ACCESS_KEY_ID']
        secret = self.settings['AWS_SECRET_ACCESS_KEY']
        if not re.fullmatch(r'[a-z0-9-]{1,64}', region) or not key or not secret or any(c in key + secret for c in '\r\n'):
            raise ValueError('Invalid SQL storage identity')
        digest = hashlib.sha256(data).hexdigest()
        headers = {'host': self.endpoint.netloc, 'x-amz-content-sha256': digest, 'x-amz-date': now}
        if data:
            headers['content-type'] = 'application/xml'
            # S3 DeleteObjects requires Content-MD5; SigV4 also binds SHA256.
            headers['content-md5'] = base64.b64encode(hashlib.md5(data, usedforsecurity=False).digest()).decode()
        names = ';'.join(sorted(headers))
        canonical_headers = ''.join(k + ':' + headers[k] + '\n' for k in sorted(headers))
        query = urllib.parse.urlencode(sorted(query.items()), quote_via=urllib.parse.quote)
        path = '/' + self.bucket
        canonical = '\n'.join([method, path, query, canonical_headers, names, digest])
        scope = day + '/' + region + '/s3/aws4_request'
        message = 'AWS4-HMAC-SHA256\n' + now + '\n' + scope + '\n' + hashlib.sha256(canonical.encode()).hexdigest()
        signing = ('AWS4' + secret).encode()
        for part in (day, region, 's3', 'aws4_request'):
            signing = hmac.new(signing, part.encode(), hashlib.sha256).digest()
        signature = hmac.new(signing, message.encode(), hashlib.sha256).hexdigest()
        headers['Authorization'] = 'AWS4-HMAC-SHA256 Credential=' + key + '/' + scope + ', SignedHeaders=' + names + ', Signature=' + signature
        request = urllib.request.Request(urllib.parse.urlunsplit(('https', self.endpoint.netloc, path, query, '')), data=data or None, headers=headers, method=method)
        try:
            with self.client.open(request, timeout=30) as response:
                body = response.read((2 << 20) + 1)
                if response.status != 200 or len(body) > 2 << 20:
                    raise BackupAccessError('backup_storage_unavailable')
                try:
                    root = ET.fromstring(body)
                except ET.ParseError:
                    raise BackupAccessError('backup_storage_unavailable') from None
                # Normalize only S3's XML namespace, never arbitrary element names.
                for node in root.iter():
                    node.tag = node.tag.removeprefix('{http://s3.amazonaws.com/doc/2006-03-01/}')
                return root
        except urllib.error.HTTPError as error:
            try:
                body = error.read(65536)
            finally:
                error.close()
            raise BackupAccessError(classify(error.code, body)) from None
        except (urllib.error.URLError, OSError):
            raise BackupAccessError('backup_storage_unavailable') from None

    def listing(self, prefix, *, delimiter=False):
        if not prefix.startswith(self.prefix):
            raise ValueError('SQL retention cannot leave its configured prefix')
        items, seen = [], set()
        query = {'list-type': '2', 'max-keys': '1000', 'prefix': prefix}
        if delimiter:
            query['delimiter'] = '/'
        for _ in range(100):
            root = self.request('GET', query)
            if root.tag != 'ListBucketResult' or root.findtext('Name') != self.bucket or root.findtext('Prefix') != prefix:
                raise ValueError('SQL listing destination mismatch')
            if delimiter:
                batch = [row.findtext('Prefix', '') for row in root.findall('CommonPrefixes')]
            else:
                batch = [row.findtext('Key', '') for row in root.findall('Contents')]
            if any(not value.startswith(prefix) or value in seen for value in batch) or len(batch) != len(set(batch)):
                raise ValueError('SQL listing contains duplicate or out-of-prefix objects')
            seen.update(batch)
            items.extend(batch)
            if len(items) > 20000:
                raise ValueError('SQL retention listing exceeded its bounded budget')
            truncated = root.findtext('IsTruncated')
            if truncated == 'false':
                return items
            token = root.findtext('NextContinuationToken', '')
            if truncated != 'true' or not token or token == query.get('continuation-token'):
                raise ValueError('SQL listing pagination is incomplete')
            query['continuation-token'] = token
        raise ValueError('SQL retention pagination exceeded its bounded budget')

    def delete_snapshot(self, prefix, keys):
        suffix = prefix.removeprefix(self.prefix)
        if not prefix.startswith(self.prefix) or not re.fullmatch(r'snapshot-[0-9]{8}T[0-9]{6}-[a-f0-9]{12}/', suffix):
            raise ValueError('Only an exact obsolete SQL snapshot prefix may be deleted')
        if len(keys) != len(set(keys)) or any(not key.startswith(prefix) for key in keys):
            raise ValueError('SQL deletion left the reviewed snapshot prefix')
        for offset in range(0, len(keys), 1000):
            batch = keys[offset:offset + 1000]
            request = ET.Element('Delete', xmlns='http://s3.amazonaws.com/doc/2006-03-01/')
            for key in batch:
                ET.SubElement(ET.SubElement(request, 'Object'), 'Key').text = key
            ET.SubElement(request, 'Quiet').text = 'false'
            result = self.request('POST', {'delete': ''}, ET.tostring(request, encoding='utf-8', xml_declaration=True))
            deleted = [row.findtext('Key') for row in result.findall('Deleted')]
            if result.tag != 'DeleteResult' or result.findall('Error') or len(deleted) != len(batch) or set(deleted) != set(batch):
                raise ValueError('SQL logical deletion was incomplete; retained recovery points remain protected')
