// Bounded, private S3 migration. This command never changes application settings.
package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"reflect"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"
)

const maxObject = 4 << 20
const maxTotal = 256 << 20

type api interface {
	ListObjectsV2(context.Context, *s3.ListObjectsV2Input, ...func(*s3.Options)) (*s3.ListObjectsV2Output, error)
	GetObject(context.Context, *s3.GetObjectInput, ...func(*s3.Options)) (*s3.GetObjectOutput, error)
	PutObject(context.Context, *s3.PutObjectInput, ...func(*s3.Options)) (*s3.PutObjectOutput, error)
}
type store struct {
	API              api
	Bucket, Identity string
}
type object struct {
	Key         string `json:"key"`
	Size        int64  `json:"size"`
	Checksum    string `json:"checksum"`
	ContentType string `json:"content_type"`
}
type plan struct {
	Version       int      `json:"version"`
	Source        string   `json:"source_identity"`
	Destination   string   `json:"destination_identity"`
	ReferencesSHA string   `json:"references_sha256"`
	Objects       []object `json:"objects"`
}
type reference struct {
	ID, Namespace, Checksum string
	Size                    int64
	ContentType             string `json:"content_type"`
}
type referenceFile struct {
	Entries           []reference
	ChecksumsVerified bool `json:"checksums_verified"`
}
type settings map[string]string
type configuration struct{ Source, Destination settings }

var keyPattern = regexp.MustCompile(`^media/(?:artwork|clean|quarantine|video/clean|video/quarantine)/[a-f0-9-]{36}(?:/[a-z0-9-]{1,16})?$`)
var hashPattern = regexp.MustCompile(`^[a-f0-9]{64}$`)

func digest(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }
func privateJSON(path string, out any) ([]byte, error) {
	root, err := os.OpenRoot(filepath.Dir(path))
	if err != nil {
		return nil, errors.New("private input directory unavailable")
	}
	defer root.Close()
	f, err := root.OpenFile(filepath.Base(path), os.O_RDONLY|syscall.O_NOFOLLOW|syscall.O_NONBLOCK, 0)
	if err != nil {
		return nil, errors.New("private input unavailable")
	}
	defer f.Close()
	i, err := f.Stat()
	if err != nil {
		return nil, err
	}
	s, ok := i.Sys().(*syscall.Stat_t)
	if !ok || !i.Mode().IsRegular() || i.Mode().Perm()&0077 != 0 || int64(s.Uid) != int64(os.Getuid()) || s.Nlink != 1 || i.Size() > 32<<20 {
		return nil, errors.New("unsafe private input")
	}
	b, err := io.ReadAll(io.LimitReader(f, 32<<20+1))
	if err != nil {
		return nil, err
	}
	d := json.NewDecoder(bytes.NewReader(b))
	d.DisallowUnknownFields()
	if err = d.Decode(out); err != nil {
		return nil, errors.New("invalid private input")
	}
	if d.Decode(new(any)) != io.EOF {
		return nil, errors.New("trailing private input")
	}
	return b, nil
}
func save(path string, value any) error {
	parent := filepath.Dir(path)
	info, err := os.Lstat(parent)
	if err != nil {
		return err
	}
	if !filepath.IsAbs(path) || !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		return errors.New("private output directory required")
	}
	b, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(parent)
	if err != nil {
		return errors.New("private output directory unavailable")
	}
	defer root.Close()
	f, err := root.OpenFile(filepath.Base(path), os.O_WRONLY|os.O_CREATE|os.O_EXCL|syscall.O_NOFOLLOW, 0600)
	if err != nil {
		return errors.New("exclusive output required")
	}
	_, err = f.Write(b)
	if err == nil {
		err = f.Sync()
	}
	closeErr := f.Close()
	if err != nil {
		return err
	}
	return closeErr
}
func connect(v settings, source bool) (store, error) {
	ep := v["MEDIA_S3_ENDPOINT"]
	u, err := url.Parse(ep)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || v["MEDIA_S3_BUCKET"] == "" || v["MEDIA_S3_REGION"] == "" || v["MEDIA_S3_ACCESS_KEY"] == "" || v["MEDIA_S3_SECRET_KEY"] == "" {
		return store{}, errors.New("invalid connection")
	}
	t := &http.Transport{TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS12}, Proxy: nil}
	if source {
		if ep != "https://object-gateway:8443" || net.ParseIP(v["object_ip"]) == nil {
			return store{}, errors.New("source must be the provisioned private gateway")
		}
		caRoot, err := os.OpenRoot(filepath.Dir(v["ca_file"]))
		if err != nil {
			return store{}, errors.New("source CA directory unavailable")
		}
		defer caRoot.Close()
		ca, err := caRoot.ReadFile(filepath.Base(v["ca_file"]))
		if err != nil {
			return store{}, errors.New("source CA unavailable")
		}
		pool := x509.NewCertPool()
		if !pool.AppendCertsFromPEM(ca) {
			return store{}, errors.New("source CA invalid")
		}
		t.TLSClientConfig.RootCAs = pool
		d := &net.Dialer{Timeout: 5 * time.Second}
		t.DialContext = func(ctx context.Context, network, address string) (net.Conn, error) {
			if address != "object-gateway:8443" {
				return nil, errors.New("unexpected source target")
			}
			return d.DialContext(ctx, network, net.JoinHostPort(v["object_ip"], "8443"))
		}
	} else if u.Hostname() == "" || u.Port() != "" || net.ParseIP(u.Hostname()) != nil || !strings.Contains(u.Hostname(), ".") {
		return store{}, errors.New("external provider DNS required")
	}
	c := s3.NewFromConfig(aws.Config{Region: v["MEDIA_S3_REGION"], Credentials: credentials.NewStaticCredentialsProvider(v["MEDIA_S3_ACCESS_KEY"], v["MEDIA_S3_SECRET_KEY"], ""), HTTPClient: &http.Client{Transport: t, Timeout: 20 * time.Second, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}, RetryMaxAttempts: 1}, func(o *s3.Options) { o.BaseEndpoint = aws.String(ep); o.UsePathStyle = true })
	return store{c, v["MEDIA_S3_BUCKET"], digest([]byte(ep + "\n" + v["MEDIA_S3_REGION"] + "\n" + v["MEDIA_S3_BUCKET"]))}, nil
}
func list(ctx context.Context, s store) (map[string]int64, error) {
	r := map[string]int64{}
	var token *string
	seen := map[string]bool{}
	var total int64
	for {
		p, err := s.API.ListObjectsV2(ctx, &s3.ListObjectsV2Input{Bucket: aws.String(s.Bucket), Prefix: aws.String("media/"), MaxKeys: aws.Int32(1000), ContinuationToken: token})
		if err != nil {
			return nil, errors.New("listing failed")
		}
		for _, item := range p.Contents {
			k := aws.ToString(item.Key)
			n := aws.ToInt64(item.Size)
			if _, ok := r[k]; ok || !keyPattern.MatchString(k) || n <= 0 || n > maxObject || len(r) >= 100000 {
				return nil, errors.New("unexpected object or size")
			}
			r[k] = n
			total += n
			if total > maxTotal {
				return nil, errors.New("inventory byte bound exceeded")
			}
		}
		if !aws.ToBool(p.IsTruncated) {
			break
		}
		token = p.NextContinuationToken
		if token == nil || *token == "" || seen[*token] {
			return nil, errors.New("invalid pagination")
		}
		seen[*token] = true
	}
	return r, nil
}
func missing(err error) bool {
	var a smithy.APIError
	return errors.As(err, &a) && (a.ErrorCode() == "NoSuchKey" || a.ErrorCode() == "NotFound")
}
func read(ctx context.Context, s store, o object) ([]byte, error) {
	r, err := s.API.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(s.Bucket), Key: aws.String(o.Key)})
	if err != nil {
		return nil, err
	}
	defer r.Body.Close()
	b, err := io.ReadAll(io.LimitReader(r.Body, maxObject+1))
	if err != nil {
		return nil, errors.New("object read failed")
	}
	if int64(len(b)) != o.Size || digest(b) != o.Checksum || aws.ToString(r.ContentType) != o.ContentType {
		return nil, errors.New("object content mismatch")
	}
	return b, nil
}
func validate(p plan, src, dst store) error {
	if p.Version != 1 || p.Source != src.Identity || p.Destination != dst.Identity || src.Identity == dst.Identity || !hashPattern.MatchString(p.ReferencesSHA) || len(p.Objects) == 0 || len(p.Objects) > 100000 {
		return errors.New("plan identity or bounds invalid")
	}
	var total int64
	previous := ""
	for _, o := range p.Objects {
		if !keyPattern.MatchString(o.Key) || o.Key <= previous || o.Size <= 0 || o.Size > maxObject || !hashPattern.MatchString(o.Checksum) || o.ContentType == "" || strings.ContainsAny(o.ContentType, "\r\n\x00") {
			return errors.New("invalid or duplicate plan object")
		}
		previous = o.Key
		total += o.Size
	}
	if total > maxTotal {
		return errors.New("plan byte bound exceeded")
	}
	return nil
}
func verifySource(ctx context.Context, s store, p plan) error {
	listed, err := list(ctx, s)
	if err != nil {
		return err
	}
	expected := map[string]int64{}
	for _, o := range p.Objects {
		expected[o.Key] = o.Size
	}
	if !reflect.DeepEqual(listed, expected) {
		return errors.New("source inventory drift")
	}
	for _, o := range p.Objects {
		if _, err = read(ctx, s, o); err != nil {
			return errors.New("source verification failed")
		}
	}
	return nil
}
func transfer(ctx context.Context, src, dst store, p plan, copyObjects bool, progress func(int) error) error {
	return transferWithPolicy(ctx, src, dst, p, copyObjects, progress, true, func() error { return nil })
}
func transferWithPolicy(ctx context.Context, src, dst store, p plan, copyObjects bool, progress func(int) error, conditional bool, fence func() error) error {
	if err := validate(p, src, dst); err != nil {
		return err
	}
	if err := verifySource(ctx, src, p); err != nil {
		return err
	}
	listed, err := list(ctx, dst)
	if err != nil {
		return err
	}
	expected := map[string]object{}
	for _, o := range p.Objects {
		expected[o.Key] = o
	}
	for k, n := range listed {
		o, ok := expected[k]
		if !ok || o.Size != n {
			return errors.New("destination inventory conflict")
		}
		if _, err = read(ctx, dst, o); err != nil {
			return errors.New("destination content conflict")
		}
	}
	for i, o := range p.Objects {
		if _, ok := listed[o.Key]; !ok {
			if !copyObjects {
				return errors.New("destination is incomplete")
			}
			if err := copyMissing(ctx, src, dst, o, conditional, fence); err != nil {
				return err
			}
		}
		if _, err = read(ctx, dst, o); err != nil {
			return errors.New("destination readback failed")
		}
		if err = progress(i + 1); err != nil {
			return err
		}
	}
	if err = verifySource(ctx, src, p); err != nil {
		return err
	}
	if err = verifySource(ctx, dst, p); err != nil {
		return errors.New("destination final verification failed")
	}
	return nil
}

// Recheck immediately before creating. A matching object needs only verification.
func copyMissing(ctx context.Context, src, dst store, o object, conditional bool, fence func() error) error {
	if _, err := read(ctx, dst, o); err == nil {
		return nil
	} else if !missing(err) {
		return errors.New("destination pre-create check failed")
	}
	b, err := read(ctx, src, o)
	if err != nil {
		return errors.New("source changed before copy")
	}
	sum := sha256.Sum256(b)
	if err = fence(); err != nil {
		return err
	}
	input := &s3.PutObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(o.Key), Body: bytes.NewReader(b), ContentLength: aws.Int64(o.Size), ContentType: aws.String(o.ContentType), ChecksumSHA256: aws.String(base64.StdEncoding.EncodeToString(sum[:]))}
	if conditional {
		input.IfNoneMatch = aws.String("*")
	}
	_, err = dst.API.PutObject(ctx, input)
	if err != nil {
		return errors.New("conditional write uncertain or refused; inspect or resume same plan")
	}
	return nil
}

func buildPlan(ctx context.Context, src, dst store, path string) (plan, error) {
	// The reference file is generated by fixed SELECTs with database checksums.
	var raw struct {
		Time, TSO         string
		Entries           []reference
		ChecksumsVerified bool `json:"checksums_verified"`
		CutoverSnapshot   bool `json:"cutover_snapshot"`
	}
	b, err := privateJSON(path, &raw)
	if err != nil || !raw.ChecksumsVerified {
		return plan{}, errors.New("verified references required")
	}
	p := plan{1, src.Identity, dst.Identity, digest(b), nil}
	for _, r := range raw.Entries {
		p.Objects = append(p.Objects, object{"media/" + r.Namespace + "/" + r.ID, r.Size, r.Checksum, r.ContentType})
	}
	sort.Slice(p.Objects, func(i, j int) bool { return p.Objects[i].Key < p.Objects[j].Key })
	if err = validate(p, src, dst); err != nil {
		return p, err
	}
	return p, verifySource(ctx, src, p)
}
func probe(ctx context.Context, dst store, endpoint string) (conditional bool, result error) {
	// Exact synthetic keys only; caller invokes before copying customer content.
	c, ok := dst.API.(*s3.Client)
	if !ok {
		return false, errors.New("probe requires S3 client")
	}
	versioning, err := c.GetBucketVersioning(ctx, &s3.GetBucketVersioningInput{Bucket: aws.String(dst.Bucket)})
	if err != nil || versioning.Status == "Enabled" {
		return false, errors.New("expected versioning-disabled destination")
	}
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return false, err
	}
	prefix := "media/checks/storage-migration-" + hex.EncodeToString(id) + "/"
	keys := []string{prefix + "0", prefix + "1", prefix + "2"}
	conditional = true
	defer func() {
		for _, key := range keys {
			c.DeleteObject(context.WithoutCancel(ctx), &s3.DeleteObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key)})
		}
	}()
	for i, key := range keys {
		b := bytes.Repeat([]byte{byte(i + 1)}, maxObject)
		sum := sha256.Sum256(b)
		in := &s3.PutObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key), Body: bytes.NewReader(b), ContentType: aws.String("application/octet-stream"), ChecksumSHA256: aws.String(base64.StdEncoding.EncodeToString(sum[:])), IfNoneMatch: aws.String("*")}
		if _, err := c.PutObject(ctx, in); err != nil {
			return false, errors.New("conditional creation unavailable")
		}
		other := []byte("synthetic conditional-write diagnostic")
		h := sha256.Sum256(other)
		in.Body = bytes.NewReader(other)
		in.ChecksumSHA256 = aws.String(base64.StdEncoding.EncodeToString(h[:]))
		_, err := c.PutObject(ctx, in)
		var ae smithy.APIError
		if errors.As(err, &ae) && ae.ErrorCode() == "PreconditionFailed" {
			// Keep the conjunction of every conditional-write observation.
		} else if err == nil {
			// Some S3-compatible providers ignore If-None-Match. Record that
			// limitation honestly; production copies then require the fence.
			conditional = false
			if _, e := read(ctx, dst, object{key, int64(len(other)), digest(other), "application/octet-stream"}); e != nil {
				return false, errors.New("conditional diagnostic readback failed")
			}
			_, e := c.PutObject(ctx, &s3.PutObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key), Body: bytes.NewReader(b), ContentLength: aws.Int64(int64(len(b))), ContentType: aws.String("application/octet-stream"), ChecksumSHA256: aws.String(base64.StdEncoding.EncodeToString(sum[:]))})
			if e != nil {
				return false, errors.New("synthetic probe restore failed")
			}
		} else {
			return false, errors.New("conditional behavior unavailable")
		}
		if _, err = read(ctx, dst, object{key, int64(len(b)), digest(b), "application/octet-stream"}); err != nil {
			return false, errors.New("probe readback failed")
		}
		if i == 0 {
			anonymous := &http.Client{Timeout: 15 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{MinVersion: tls.VersionTLS12}}, CheckRedirect: func(_ *http.Request, _ []*http.Request) error { return http.ErrUseLastResponse }}
			for _, suffix := range []string{"/" + dst.Bucket + "/" + key, "/" + dst.Bucket + "?list-type=2"} {
				req, e := http.NewRequestWithContext(ctx, http.MethodGet, endpoint+suffix, nil)
				if e != nil {
					return false, errors.New("anonymous probe request invalid")
				}
				response, e := anonymous.Do(req)
				if e != nil {
					return false, errors.New("anonymous access check unavailable")
				}
				response.Body.Close()
				if response.StatusCode != http.StatusForbidden {
					return false, errors.New("anonymous access was not denied")
				}
			}
		}
		out, err := c.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key), Range: aws.String("bytes=4194296-4194303")})
		if err != nil {
			return false, errors.New("range read failed")
		}
		part, e := io.ReadAll(io.LimitReader(out.Body, 9))
		out.Body.Close()
		if e != nil || !bytes.Equal(part, b[len(b)-8:]) || aws.ToString(out.ContentRange) != "bytes 4194296-4194303/4194304" {
			return false, errors.New("range content mismatch")
		}
	}
	for _, key := range keys {
		if _, err := c.DeleteObject(ctx, &s3.DeleteObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key)}); err != nil {
			return false, errors.New("probe cleanup failed")
		}
		out, err := c.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(dst.Bucket), Key: aws.String(key)})
		if out != nil && out.Body != nil {
			out.Body.Close()
		}
		if !missing(err) {
			return false, errors.New("probe cleanup not confirmed")
		}
	}
	return conditional, nil
}
func verifyFence() error {
	fd, err := strconv.Atoi(os.Getenv("MEDIA_TRANSFER_LOCK_FD"))
	if err != nil || fd < 3 {
		return errors.New("inherited deployment lock required")
	}
	path, err := os.Readlink(fmt.Sprintf("/proc/self/fd/%d", fd))
	if err != nil || path != "/srv/playora/installation/operations/boosterplus-production.lock" {
		return errors.New("wrong deployment lock")
	}
	if err = syscall.Flock(fd, syscall.LOCK_EX|syscall.LOCK_NB); err != nil {
		return errors.New("deployment lock unavailable")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	output, err := exec.CommandContext(ctx, "docker", "inspect", "--format", "{{.State.Running}}", "boosterplus-production-api-1", "boosterplus-production-worker-1").Output()
	if err != nil || string(output) != "false\nfalse\n" {
		return errors.New("both media writers must remain stopped")
	}
	output, err = exec.CommandContext(ctx, "docker", "ps", "--filter", "label=com.docker.compose.project=boosterplus-production", "--format", "{{.Label \"com.docker.compose.service\"}}").Output()
	if err != nil {
		return errors.New("cannot verify one-off media writers")
	}
	for _, service := range strings.Fields(string(output)) {
		if service == "api" || service == "worker" {
			return errors.New("one-off media writer still running")
		}
	}
	return nil
}

type beginning struct {
	Mode         string `json:"mode"`
	PlanSHA      string `json:"plan_sha256"`
	InitialEmpty bool   `json:"initial_destination_empty"`
}

func run() error {
	if len(os.Args) < 4 {
		return errors.New("usage: media-transfer plan|copy|verify|probe private-config input [exclusive-output]")
	}
	var cfg configuration
	if _, err := privateJSON(os.Args[2], &cfg); err != nil {
		return err
	}
	src, err := connect(cfg.Source, true)
	if err != nil {
		return err
	}
	dst, err := connect(cfg.Destination, false)
	if err != nil {
		return err
	}
	if src.Identity == dst.Identity {
		return errors.New("source and destination must differ")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	if os.Args[1] == "probe" {
		if len(os.Args) != 4 {
			return errors.New("probe requires an exclusive receipt path")
		}
		conditional, err := probe(ctx, dst, cfg.Destination["MEDIA_S3_ENDPOINT"])
		if err != nil {
			return err
		}
		return save(os.Args[3], map[string]any{"passed": true, "conditional_create_enforced": conditional, "fenced_copy_required": !conditional, "three_chunks_verified": true, "range_reads_verified": true, "anonymous_access_denied": true, "versioning_enabled": false, "synthetic_cleanup_verified": true})
	}
	if len(os.Args) != 5 && !(os.Args[1] == "resume-fenced" && len(os.Args) == 6) {
		return errors.New("input and exclusive output required")
	}
	if os.Args[1] == "plan" {
		p, err := buildPlan(ctx, src, dst, os.Args[3])
		if err != nil {
			return err
		}
		return save(os.Args[4], p)
	}
	fenced := os.Args[1] == "copy-fenced" || os.Args[1] == "resume-fenced"
	if os.Args[1] != "copy" && os.Args[1] != "verify" && !fenced {
		return errors.New("unknown operation")
	}
	var p plan
	raw, err := privateJSON(os.Args[3], &p)
	if err != nil {
		return err
	}
	planDigest := digest(raw)
	// Exclusive receipt directory preserves interrupted runs for review/restart.
	dir := os.Args[4]
	if !filepath.IsAbs(dir) {
		return errors.New("absolute output required")
	}
	if err = os.Mkdir(dir, 0700); err != nil {
		return errors.New("new receipt directory required")
	}
	if fenced {
		if err = verifyFence(); err != nil {
			return err
		}
		if os.Args[1] == "copy-fenced" {
			objects, e := list(ctx, dst)
			if e != nil || len(objects) != 0 {
				return errors.New("first fenced copy requires an empty destination")
			}
			if err = save(filepath.Join(dir, "begin.json"), beginning{"copy-fenced", planDigest, true}); err != nil {
				return err
			}
		} else {
			var begin beginning
			if _, err = privateJSON(os.Args[5], &begin); err != nil {
				return err
			}
			if begin.Mode != "copy-fenced" || !begin.InitialEmpty || begin.PlanSHA != planDigest {
				return errors.New("same original fenced plan required")
			}
		}
	}
	gate := func() error { return nil }
	if fenced {
		gate = verifyFence
	}
	err = transferWithPolicy(ctx, src, dst, p, os.Args[1] != "verify", func(n int) error {
		return save(filepath.Join(dir, fmt.Sprintf("object-%06d.json", n)), map[string]any{"verified": n, "plan_sha256": planDigest})
	}, !fenced, gate)
	if err != nil {
		return err
	}
	return save(filepath.Join(dir, "complete.json"), map[string]any{"verified_objects": len(p.Objects), "plan_sha256": planDigest, "source_deleted": false, "activated": false})
}
func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "Media transfer stopped:", err)
		os.Exit(1)
	}
	fmt.Println("Bounded media operation passed; application activation remains separate")
}
