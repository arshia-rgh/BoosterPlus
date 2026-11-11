//go:build integration

package integration

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"math"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/httpapi"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/media"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/submissions"
)

// testVideoChunk overrides the 4 MiB production chunk so persisted MEDIA202
// scenarios stay small; scan windows keep their production size.
const testVideoChunk = 64 << 10

// Production scan window geometry (ENGINEERING_DESIGN §6), restated so the
// scenarios can check the windows the worker actually scanned.
const (
	videoScanWindow = 4<<20 - 64<<10
	videoScanStride = videoScanWindow - 64<<10
)

// gpsMarker stands in for location metadata that neutralization must erase.
var gpsMarker = []byte("+35.6895+139.6917/")

// Synthetic ISO-BMFF builders. Fixtures are generated in code; no camera files
// (or their metadata) are committed.
func mp4Box(typ string, parts ...[]byte) []byte {
	payload := bytes.Join(parts, nil)
	size := 8 + len(payload)
	if size < 0 || size > math.MaxUint32 {
		panic("synthetic box exceeds a 32-bit size")
	}
	out := make([]byte, 8, size)
	binary.BigEndian.PutUint32(out, uint32(size))
	copy(out[4:], typ)
	return append(out, payload...)
}

// mp4Stamped is a version-0 full box payload with marked creation/modification times.
func mp4Stamped(size int) []byte {
	p := make([]byte, size)
	for i := 4; i < 12; i++ {
		p[i] = 0xA5
	}
	return p
}

func mp4Trak(handler, codec string) []byte {
	tkhd := mp4Stamped(84)
	binary.BigEndian.PutUint32(tkhd[76:], 1920<<16)
	binary.BigEndian.PutUint32(tkhd[80:], 1080<<16)
	hdlr := make([]byte, 25)
	copy(hdlr[8:], handler)
	stsd := mp4Box("stsd", []byte{0, 0, 0, 0, 0, 0, 0, 1}, mp4Box(codec, make([]byte, 8)))
	minf := mp4Box("minf", mp4Box("vmhd", make([]byte, 12)), mp4Box("stbl", stsd, mp4Box("stts", make([]byte, 8))))
	return mp4Box("trak", mp4Box("tkhd", tkhd), mp4Box("mdia", mp4Box("mdhd", mp4Stamped(24)), mp4Box("hdlr", hdlr), minf))
}

type movieSpec struct {
	size      int    // exact total size
	udtaPad   int    // extra udta payload, so the metadata box can span chunk boundaries
	metaTrack bool   // a timed-metadata track: neutralized for sellers, rejected for staff
	junk      bool   // an unknown top-level box: a format rejection
	marker    []byte // optional bytes placed in mdat at markerAt
	markerAt  int
}

// movie records box offsets so neutralization can be checked byte by byte.
type movie struct {
	data                 []byte
	mvhd, udta, udtaEnd  int
	meta, metaEnd, mdata int
}

func syntheticMovie(t *testing.T, spec movieSpec) movie {
	t.Helper()
	ftyp := mp4Box("ftyp", []byte("isom"), []byte{0, 0, 2, 0}, []byte("isom"), []byte("mp42"))
	mvhd := mp4Stamped(100)
	binary.BigEndian.PutUint32(mvhd[12:], 1000)
	binary.BigEndian.PutUint32(mvhd[16:], 12500)
	children := [][]byte{mp4Box("mvhd", mvhd), mp4Trak("vide", "avc1"), mp4Trak("soun", "mp4a")}
	var m movie
	m.mvhd = len(ftyp) + 8
	offset := len(ftyp) + 8
	for _, c := range children {
		offset += len(c)
	}
	if spec.metaTrack {
		meta := mp4Trak("meta", "mebx")
		m.meta, m.metaEnd = offset, offset+len(meta)
		offset += len(meta)
		children = append(children, meta)
	}
	udta := mp4Box("udta", mp4Box("\xa9xyz", gpsMarker), make([]byte, spec.udtaPad))
	m.udta, m.udtaEnd = offset, offset+len(udta)
	children = append(children, udta)
	head := append(append([]byte{}, ftyp...), mp4Box("moov", children...)...)
	if spec.junk {
		head = append(head, mp4Box("junk", []byte("not an allowlisted top-level box"))...)
	}
	payload := spec.size - len(head) - 8
	if payload < 0 {
		t.Fatal("synthetic movie size too small", spec.size, len(head))
	}
	pattern := []byte("synthetic coded sample bytes 0123456789;")
	fill := make([]byte, payload)
	for i := range fill {
		fill[i] = pattern[i%len(pattern)]
	}
	m.mdata = len(head) + 8
	if len(spec.marker) > 0 {
		at := spec.markerAt - m.mdata
		if at < 0 || at+len(spec.marker) > len(fill) {
			t.Fatal("marker outside mdat")
		}
		copy(fill[at:], spec.marker)
	}
	head = append(head, mp4Box("mdat", fill)...)
	m.data = head
	if len(m.data) != spec.size {
		t.Fatal("synthetic movie size mismatch", len(m.data), spec.size)
	}
	return m
}

func videoChunks(data []byte) [][]byte {
	var out [][]byte
	for start := 0; start < len(data); start += testVideoChunk {
		out = append(out, data[start:min(len(data), start+testVideoChunk)])
	}
	return out
}

func videoIntent(data []byte, purpose, submissionID string) media.VideoIntent {
	sums := []string{}
	for _, chunk := range videoChunks(data) {
		sum := sha256.Sum256(chunk)
		sums = append(sums, hex.EncodeToString(sum[:]))
	}
	return media.VideoIntent{RequestKey: uuid.NewString(), Purpose: purpose, SubmissionID: submissionID, Size: int64(len(data)), ContentType: "video/mp4", Chunks: sums}
}

// videoObjectKey mirrors the server-derived video object layout.
func videoObjectKey(space, id string, n int) string {
	return fmt.Sprintf("video/%s/%s/%03d", space, id, n)
}

// recordingScanner records every scanned window (length and digest) and can be
// told to report a known signature or to be unavailable.
type recordingScanner struct {
	mu          sync.Mutex
	sizes       []int
	digests     [][32]byte
	marker      []byte
	unavailable bool
}

func (s *recordingScanner) Scan(_ context.Context, data []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.unavailable {
		return errors.New("synthetic scanner outage")
	}
	s.sizes = append(s.sizes, len(data))
	s.digests = append(s.digests, sha256.Sum256(data))
	if len(s.marker) > 0 && bytes.Contains(data, s.marker) {
		return media.ErrInfected
	}
	return nil
}

func (s *recordingScanner) set(marker []byte, unavailable bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.marker, s.unavailable = marker, unavailable
}

func (s *recordingScanner) windows() ([]int, [][32]byte) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return append([]int{}, s.sizes...), append([][32]byte{}, s.digests...)
}

// cleanScanner accepts everything; it only satisfies preconditions for tests
// that do not qualify scanning.
type cleanScanner struct{}

func (cleanScanner) Scan(context.Context, []byte) error { return nil }

// videoObjects is real private storage under a unique test prefix; cleanup also
// removes every quarantine and clean video chunk of this test database.
func videoObjects(t *testing.T, client *ent.Client) *media.S3 {
	t.Helper()
	objects := mediaObjects(t, client)
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		defer cancel()
		rows, err := client.MediaVideo.Query().All(ctx)
		if err != nil {
			t.Error(err)
			return
		}
		for _, row := range rows {
			for i := range row.ChunkCount {
				for _, space := range []string{"quarantine", "clean"} {
					if err = objects.Delete(ctx, videoObjectKey(space, row.ID, i)); err != nil {
						t.Error(err)
					}
				}
			}
		}
	})
	return objects
}

func videoStore(f *authFixture, objects media.Objects, scanner media.Scanner) *media.Store {
	return media.New(f.client, f.service, objects, scanner).WithChunkSize(testVideoChunk)
}

// uploadVideo runs the store-level intent, every chunk and finalize.
func uploadVideo(t *testing.T, store *media.Store, p *identity.Principal, admin bool, intent media.VideoIntent, data []byte) media.VideoView {
	t.Helper()
	ctx := t.Context()
	v, err := store.CreateVideo(ctx, p, admin, intent)
	if err != nil {
		t.Fatal("video intent", err)
	}
	for n, chunk := range videoChunks(data) {
		if err = store.PutChunk(ctx, p, v.ID, admin, int64(n), chunk); err != nil {
			t.Fatal("video chunk", n, err)
		}
	}
	if v, err = store.FinalizeVideo(ctx, p, v.ID, admin); err != nil || v.State != "processing" {
		t.Fatal("video finalize", v.State, err)
	}
	return v
}

// runQueue claims due jobs like the worker: media.video runs its handler and
// fails or completes the claim; any other job is acknowledged without running.
// Labels are "video:<stage>:<progress>" (suffixed "!" on failure) or the kind.
func runQueue(t *testing.T, db *sql.DB, store *media.Store, limit int) []string {
	t.Helper()
	ctx := t.Context()
	queue := jobs.New(db)
	handler := store.VideoHandler()
	seen := []string{}
	for range limit {
		job, err := queue.Claim(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if job == nil {
			break
		}
		label := job.Kind
		if job.Kind == "media.video" {
			var step struct {
				Stage    string `json:"stage"`
				Progress int64  `json:"progress"`
			}
			if err = json.Unmarshal(job.Payload, &step); err != nil {
				t.Fatal(err)
			}
			label = "video:" + step.Stage + ":" + strconv.FormatInt(step.Progress, 10)
			if handlerErr := handler(ctx, *job); handlerErr != nil {
				if err = queue.Fail(ctx, job); err != nil {
					t.Fatal(err)
				}
				seen = append(seen, label+"!")
				continue
			}
		}
		if err = queue.Complete(ctx, job); err != nil {
			t.Fatal(err)
		}
		seen = append(seen, label)
	}
	return seen
}

// processVideo drains the queue and returns the persisted row.
func processVideo(t *testing.T, f *authFixture, store *media.Store, id string) *ent.MediaVideo {
	t.Helper()
	runQueue(t, f.db, store, 64)
	row, err := f.client.MediaVideo.Get(t.Context(), id)
	if err != nil {
		t.Fatal(err)
	}
	return row
}

// readyVideo uploads and fully processes one video.
func readyVideo(t *testing.T, f *authFixture, store *media.Store, p *identity.Principal, admin bool, purpose, submissionID string, data []byte) *ent.MediaVideo {
	t.Helper()
	v := uploadVideo(t, store, p, admin, videoIntent(data, purpose, submissionID), data)
	row := processVideo(t, f, store, v.ID)
	if string(row.State) != "ready" {
		t.Fatal("synthetic video not ready", row.State, row.RejectCode)
	}
	return row
}

// cleanVideo concatenates the verified clean chunks of a ready video.
func cleanVideo(t *testing.T, objects media.Objects, row *ent.MediaVideo) []byte {
	t.Helper()
	var out []byte
	for i := range row.ChunkCount {
		part, err := objects.Get(t.Context(), videoObjectKey("clean", row.ID, i))
		if err != nil {
			t.Fatal("clean chunk missing", i, err)
		}
		sum := sha256.Sum256(part)
		if hex.EncodeToString(sum[:]) != row.CleanChecksums[i] {
			t.Fatal("clean chunk checksum mismatch", i)
		}
		out = append(out, part...)
	}
	return out
}

func objectsGone(t *testing.T, objects media.Objects, row *ent.MediaVideo) bool {
	t.Helper()
	for i := range row.ChunkCount {
		for _, space := range []string{"quarantine", "clean"} {
			if _, err := objects.Get(t.Context(), videoObjectKey(space, row.ID, i)); err == nil {
				return false
			}
		}
	}
	return true
}

// readyImage uploads one sanitized picture into a conversation through the
// normal intent/upload/finalize/scan flow and acknowledges its scan job so a
// later mail-only queue drain never runs it.
func readyImage(t *testing.T, auth *authFixture, files *media.Store, p *identity.Principal, conversationID string) string {
	t.Helper()
	ctx := t.Context()
	data := imageBytes(t)
	file, err := files.Create(ctx, p, false, mediaIntent(conversationID, "public", data))
	if err != nil {
		t.Fatal(err)
	}
	if err = files.Upload(ctx, p, file.ID, false, data); err != nil {
		t.Fatal(err)
	}
	if _, err = files.Finalize(ctx, p, file.ID, false); err != nil {
		t.Fatal(err)
	}
	scanJob(t, files, file.ID)
	executeSQL(t, auth.db, "UPDATE jobs SET state='complete' WHERE kind='media.scan' AND idempotency_key=?", "media:"+file.ID)
	return file.ID
}

// bindSubmissionProfile satisfies MEDIA202's submit rule: a current ready
// profile picture uploaded into the submission's own review conversation and
// bound through the seller media route's store method. Existing profiles are kept.
func bindSubmissionProfile(t *testing.T, auth *authFixture, intake *submissions.Store, seller *identity.Principal, v submissions.View) {
	t.Helper()
	ctx := t.Context()
	present, err := media.HasProfile(ctx, auth.client, v.Submission.ID)
	if err != nil {
		t.Fatal(err)
	}
	if present {
		return
	}
	files := media.New(auth.client, auth.service, &memoryObjects{}, cleanScanner{})
	id := readyImage(t, auth, files, seller, v.ConversationID)
	if _, err = intake.BindMedia(ctx, seller, v.Submission.ID, submissions.MediaInput{Slot: media.SlotProfile, MediaID: id}); err != nil {
		t.Fatal("bind profile picture", err)
	}
}

// bindSubmissionVideo supplies the required current video through the normal
// seller upload, scan and bind pipeline. Existing current ready videos are kept.
func bindSubmissionVideo(t *testing.T, auth *authFixture, intake *submissions.Store, seller *identity.Principal, v submissions.View) {
	t.Helper()
	ctx := t.Context()
	present, err := media.HasVideo(ctx, auth.client, v.Submission.ID)
	if err != nil {
		t.Fatal(err)
	}
	if present {
		return
	}
	store := videoStore(auth, &memoryObjects{}, cleanScanner{})
	sample := syntheticMovie(t, movieSpec{size: 2048})
	video := readyVideo(t, auth, store, seller, false, "seller", v.Submission.ID, sample.data)
	if _, err = intake.BindMedia(ctx, seller, v.Submission.ID, submissions.MediaInput{Slot: media.SlotVideo, MediaID: video.ID}); err != nil {
		t.Fatal("bind seller video", err)
	}
}

// portalClient drives the real HTTP handlers over a live server so response
// deadline renewal and Range streaming behave as in production.
type portalClient struct {
	t       *testing.T
	server  *httptest.Server
	cookies []*http.Cookie
	csrf    string
}

type httpResult struct {
	status int
	header http.Header
	body   []byte
}

func mediaServer(t *testing.T, f *authFixture, register ...func(*http.ServeMux)) *httptest.Server {
	t.Helper()
	server := httptest.NewServer(httpapi.New(f.db.PingContext, slog.New(slog.DiscardHandler), false, append([]func(*http.ServeMux){f.service.Register}, register...)...))
	t.Cleanup(server.Close)
	return server
}

func newPortalClient(t *testing.T, server *httptest.Server, portal identity.Portal, token string) *portalClient {
	t.Helper()
	c := &portalClient{t: t, server: server, cookies: []*http.Cookie{{Name: "bp-" + string(portal) + "-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode}}}
	path := "/api/v1/auth/session"
	if portal != identity.PortalCustomer {
		path = "/api/v1/auth/portals/" + string(portal) + "/session"
	}
	result := c.do(http.MethodGet, path, nil, "", nil)
	var session struct {
		CSRF string `json:"csrf_token"`
	}
	if err := json.Unmarshal(result.body, &session); err != nil || session.CSRF == "" {
		t.Fatal("session bootstrap", result.status, err)
	}
	c.csrf = session.CSRF
	for _, line := range result.header.Values("Set-Cookie") {
		if cookie, err := http.ParseSetCookie(line); err == nil && strings.HasSuffix(cookie.Name, "-browser") {
			c.cookies = append(c.cookies, &http.Cookie{Name: cookie.Name, Value: cookie.Value, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
		}
	}
	return c
}

func (c *portalClient) do(method, path string, body []byte, contentType string, headers map[string]string) httpResult {
	c.t.Helper()
	request, err := http.NewRequestWithContext(c.t.Context(), method, c.server.URL+path, bytes.NewReader(body))
	if err != nil {
		c.t.Fatal(err)
	}
	for _, cookie := range c.cookies {
		request.AddCookie(cookie)
	}
	if method != http.MethodGet && method != http.MethodHead {
		request.Header.Set("Origin", "http://localhost")
		request.Header.Set("X-Csrf-Token", c.csrf)
	}
	if contentType != "" {
		request.Header.Set("Content-Type", contentType)
	}
	for k, v := range headers {
		request.Header.Set(k, v)
	}
	response, err := c.server.Client().Do(request)
	if err != nil {
		c.t.Fatal(err)
	}
	data, err := io.ReadAll(response.Body)
	if closeErr := response.Body.Close(); closeErr != nil {
		c.t.Fatal(closeErr)
	}
	if err != nil {
		c.t.Fatal(err)
	}
	return httpResult{response.StatusCode, response.Header, data}
}

func (c *portalClient) json(method, path string, value any) httpResult {
	c.t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		c.t.Fatal(err)
	}
	return c.do(method, path, raw, "application/json", nil)
}

// anonymous performs a cookie-less public read.
func anonymous(t *testing.T, server *httptest.Server, method, path string, headers map[string]string) httpResult {
	t.Helper()
	return (&portalClient{t: t, server: server}).do(method, path, nil, "", headers)
}

func decodeJSON[T any](t *testing.T, result httpResult) T {
	t.Helper()
	var value T
	if err := json.Unmarshal(result.body, &value); err != nil {
		t.Fatal("response JSON", result.status, err, string(result.body))
	}
	return value
}

// grantURL asks for a private 15-minute preview/download grant.
func grantURL(t *testing.T, c *portalClient, base, id, action string) string {
	t.Helper()
	result := c.json(http.MethodPost, base+"/"+id+"/"+action, map[string]any{})
	if result.status != http.StatusOK {
		t.Fatal("grant", action, result.status, string(result.body))
	}
	return decodeJSON[map[string]string](t, result)["url"]
}

// assertVideoHeaders checks the fixed video response headers (ENGINEERING_DESIGN §10).
func assertVideoHeaders(t *testing.T, result httpResult, contentType, disposition, cache, etag string) {
	t.Helper()
	h := result.header
	if h.Get("Content-Type") != contentType || h.Get("X-Content-Type-Options") != "nosniff" || h.Get("Content-Security-Policy") != "default-src 'none'; sandbox" || h.Get("Cache-Control") != cache || h.Get("Content-Disposition") != disposition || h.Get("ETag") != etag || h.Get("Content-Encoding") != "" {
		t.Fatalf("unexpected video headers: %v", h)
	}
}

// assertRangeServing checks 206 across a chunk boundary, 200, HEAD, 304,
// 416, If-Range mismatch and multi-range downgrade on one video URL.
func assertRangeServing(t *testing.T, get func(method string, headers map[string]string) httpResult, clean []byte, etag string) {
	t.Helper()
	size := strconv.Itoa(len(clean))
	start, end := testVideoChunk-6, testVideoChunk+9
	partial := get(http.MethodGet, map[string]string{"Range": "bytes=" + strconv.Itoa(start) + "-" + strconv.Itoa(end)})
	if partial.status != http.StatusPartialContent || partial.header.Get("Content-Range") != "bytes "+strconv.Itoa(start)+"-"+strconv.Itoa(end)+"/"+size || partial.header.Get("Content-Length") != "16" || partial.header.Get("Accept-Ranges") != "bytes" || !bytes.Equal(partial.body, clean[start:end+1]) {
		t.Fatal("range across a chunk boundary", partial.status, partial.header.Get("Content-Range"))
	}
	open := get(http.MethodGet, map[string]string{"Range": "bytes=" + strconv.Itoa(len(clean)-5) + "-"})
	if open.status != http.StatusPartialContent || !bytes.Equal(open.body, clean[len(clean)-5:]) {
		t.Fatal("open range", open.status)
	}
	full := get(http.MethodGet, nil)
	if full.status != http.StatusOK || full.header.Get("Content-Length") != size || !bytes.Equal(full.body, clean) {
		t.Fatal("full stream", full.status)
	}
	head := get(http.MethodHead, nil)
	if head.status != http.StatusOK || head.header.Get("Content-Length") != size || len(head.body) != 0 {
		t.Fatal("HEAD", head.status)
	}
	if cached := get(http.MethodGet, map[string]string{"If-None-Match": etag}); cached.status != http.StatusNotModified || len(cached.body) != 0 {
		t.Fatal("strong ETag revalidation", cached.status)
	}
	if beyond := get(http.MethodGet, map[string]string{"Range": "bytes=" + strconv.Itoa(len(clean)+10) + "-"}); beyond.status != http.StatusRequestedRangeNotSatisfiable || beyond.header.Get("Content-Range") != "bytes */"+size {
		t.Fatal("unsatisfiable range", beyond.status)
	}
	if stale := get(http.MethodGet, map[string]string{"Range": "bytes=0-1", "If-Range": `"stale"`}); stale.status != http.StatusOK || !bytes.Equal(stale.body, clean) {
		t.Fatal("If-Range mismatch must return the full entity", stale.status)
	}
	if multi := get(http.MethodGet, map[string]string{"Range": "bytes=0-1,4-5"}); multi.status != http.StatusOK || !bytes.Equal(multi.body, clean) || strings.Contains(multi.header.Get("Content-Type"), "multipart") {
		t.Fatal("multi-range must be downgraded to one full response", multi.status)
	}
}
