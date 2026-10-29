package media

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/mediavideo"
)

type memoryObjects struct {
	mu   sync.Mutex
	data map[string][]byte
	gets int
}

func (m *memoryObjects) Put(_ context.Context, key string, data []byte, _ string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.data == nil {
		m.data = map[string][]byte{}
	}
	m.data[key] = bytes.Clone(data)
	return nil
}

func (m *memoryObjects) Get(_ context.Context, key string) ([]byte, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.gets++
	data, ok := m.data[key]
	if !ok {
		return nil, errors.New("missing object")
	}
	return bytes.Clone(data), nil
}

func (m *memoryObjects) Delete(_ context.Context, key string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.data, key)
	return nil
}

const testVideoID = "0b5f0a8e-6a5c-4f53-9a3e-6f2b1c9d7e10"

// storedVideo writes content as clean chunks and returns its ready row.
func storedVideo(t *testing.T, objects *memoryObjects, content []byte, chunk int64) *ent.MediaVideo {
	t.Helper()
	sums := []string{}
	for i := int64(0); i*chunk < int64(len(content)); i++ {
		part := content[i*chunk : min((i+1)*chunk, int64(len(content)))]
		hash := sha256.Sum256(part)
		sums = append(sums, hex.EncodeToString(hash[:]))
		if err := objects.Put(t.Context(), videoKey("clean", testVideoID, i), part, ""); err != nil {
			t.Fatal(err)
		}
	}
	return &ent.MediaVideo{ID: testVideoID, Purpose: mediavideo.PurposeListing, State: mediavideo.StateReady, Size: int64(len(content)), ChunkCount: len(sums), CleanChecksums: sums, CleanManifest: strings.Repeat("ab", 32), Container: "mp4"}
}

func TestChunkFileVerifiesAcrossBoundaries(t *testing.T) {
	t.Parallel()
	content := []byte("0123456789abcdefghijklmnopqrstuvwxyzABCD") // 40 bytes, chunks of 16
	objects := &memoryObjects{}
	row := storedVideo(t, objects, content, 16)
	renewals := 0
	file := &chunkFile{ctx: t.Context(), objects: objects, id: row.ID, space: "clean", sums: row.CleanChecksums, size: row.Size, chunk: 16, keep: 1, renew: func() error { renewals++; return nil }}
	if end, err := file.Seek(0, io.SeekEnd); err != nil || end != 40 || objects.gets != 0 {
		t.Fatal("seek performed I/O or returned a wrong size")
	}
	if _, err := file.Seek(14, io.SeekStart); err != nil {
		t.Fatal(err)
	}
	got, err := io.ReadAll(file)
	if err != nil || !bytes.Equal(got, content[14:]) || renewals < 3 {
		t.Fatal("cross-boundary read failed or did not renew the write deadline", err, renewals)
	}
	window := make([]byte, 20)
	var n int
	if n, err = file.ReadAt(window, 10); err != nil || n != 20 || !bytes.Equal(window, content[10:30]) {
		t.Fatal("ReadAt across chunks failed", err)
	}
	if n, err = file.ReadAt(window, 30); !errors.Is(err, io.EOF) || n != 10 {
		t.Fatal("ReadAt past the end must report EOF", err)
	}
	if len(file.cache) > 1 {
		t.Fatal("more than one chunk cached")
	}
	tampered := bytes.Clone(content[16:32])
	tampered[3] ^= 1
	if err = objects.Put(t.Context(), videoKey("clean", row.ID, 1), tampered, ""); err != nil {
		t.Fatal(err)
	}
	fresh := &chunkFile{ctx: t.Context(), objects: objects, id: row.ID, space: "clean", sums: row.CleanChecksums, size: row.Size, chunk: 16, keep: 2}
	if _, err = fresh.ReadAt(window, 10); !errors.Is(err, errIntegrity) || !errors.Is(fresh.err, errIntegrity) {
		t.Fatal("tampered chunk bytes were returned", err)
	}
	if code, _ := rejected(integrity(err)); code != rejectIntegrity {
		t.Fatal("quarantine mismatch is not a deterministic integrity rejection")
	}
	failing := &chunkFile{ctx: t.Context(), objects: objects, id: row.ID, space: "clean", sums: row.CleanChecksums, size: row.Size, chunk: 16, keep: 1, renew: func() error { return http.ErrNotSupported }}
	if _, err = failing.Read(window); !errors.Is(err, http.ErrNotSupported) {
		t.Fatal("unsupported write-deadline renewal was ignored")
	}
}

func TestServeVideoRangesAndHeaders(t *testing.T) {
	content := bytes.Repeat([]byte("PLAYORA-video!"), 5) // 70 bytes
	objects := &memoryObjects{}
	row := storedVideo(t, objects, content, 16)
	store := &Store{objects: objects, chunk: 16, logger: slog.New(slog.DiscardHandler)}
	var checks atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		check := func(context.Context) error { checks.Add(1); return nil }
		if err := store.serveVideo(w, r, row, "video/mp4", "inline", "video.mp4", "public, no-cache", check); err != nil {
			w.WriteHeader(http.StatusTeapot)
		}
	}))
	defer server.Close()
	etag := `"` + row.CleanManifest + `"`
	for name, tc := range map[string]struct {
		method  string
		headers map[string]string
		status  int
		body    []byte
		rangeHd string
	}{
		"full":          {http.MethodGet, nil, http.StatusOK, content, ""},
		"first bytes":   {http.MethodGet, map[string]string{"Range": "bytes=0-1"}, http.StatusPartialContent, content[:2], "bytes 0-1/70"},
		"boundary":      {http.MethodGet, map[string]string{"Range": "bytes=14-33"}, http.StatusPartialContent, content[14:34], "bytes 14-33/70"},
		"open range":    {http.MethodGet, map[string]string{"Range": "bytes=60-"}, http.StatusPartialContent, content[60:], "bytes 60-69/70"},
		"multi range":   {http.MethodGet, map[string]string{"Range": "bytes=0-1,4-5"}, http.StatusOK, content, ""},
		"unsatisfiable": {http.MethodGet, map[string]string{"Range": "bytes=100-200"}, http.StatusRequestedRangeNotSatisfiable, nil, "bytes */70"},
		"not modified":  {http.MethodGet, map[string]string{"If-None-Match": etag}, http.StatusNotModified, nil, ""},
		"if-range miss": {http.MethodGet, map[string]string{"Range": "bytes=0-1", "If-Range": `"other"`}, http.StatusOK, content, ""},
		"if-range hit":  {http.MethodGet, map[string]string{"Range": "bytes=0-1", "If-Range": etag}, http.StatusPartialContent, content[:2], "bytes 0-1/70"},
		"head":          {http.MethodHead, nil, http.StatusOK, nil, ""},
	} {
		req, err := http.NewRequestWithContext(t.Context(), tc.method, server.URL, nil)
		if err != nil {
			t.Fatal(err)
		}
		for k, v := range tc.headers {
			req.Header.Set(k, v)
		}
		resp, err := server.Client().Do(req)
		if err != nil {
			t.Fatal(name, err)
		}
		body, err := io.ReadAll(resp.Body)
		if closeErr := resp.Body.Close(); err != nil || closeErr != nil {
			t.Fatal(name, err, closeErr)
		}
		if resp.StatusCode != tc.status || tc.body != nil && !bytes.Equal(body, tc.body) || resp.Header.Get("Content-Range") != tc.rangeHd {
			t.Fatalf("%s: status %d range %q body %q", name, resp.StatusCode, resp.Header.Get("Content-Range"), body)
		}
		if resp.StatusCode != http.StatusRequestedRangeNotSatisfiable && (resp.Header.Get("ETag") != etag || resp.Header.Get("Cache-Control") != "public, no-cache") {
			t.Fatalf("%s: cache validators missing", name)
		}
		if resp.StatusCode == http.StatusOK || resp.StatusCode == http.StatusPartialContent {
			if resp.Header.Get("Content-Type") != "video/mp4" || resp.Header.Get("X-Content-Type-Options") != "nosniff" || resp.Header.Get("Content-Security-Policy") != "default-src 'none'; sandbox" || resp.Header.Get("Content-Disposition") != `inline; filename="video.mp4"` || resp.Header.Get("Accept-Ranges") != "bytes" || resp.Header.Get("Content-Encoding") != "" {
				t.Fatalf("%s: unsafe or missing headers %v", name, resp.Header)
			}
		}
		if name == "first bytes" && resp.Header.Get("Content-Length") != "2" {
			t.Fatal("range length mismatch")
		}
	}
	if checks.Load() == 0 {
		t.Fatal("access was not rechecked before reading chunks")
	}
	if !drained() {
		t.Fatal("stream slot leaked")
	}
	// A tampered chunk aborts the response rather than serving changed bytes.
	if err := objects.Put(t.Context(), videoKey("clean", row.ID, 2), bytes.Repeat([]byte{'x'}, 16), ""); err != nil {
		t.Fatal(err)
	}
	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, server.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	if resp, err := server.Client().Do(req); err == nil {
		body, readErr := io.ReadAll(resp.Body)
		if closeErr := resp.Body.Close(); closeErr != nil {
			t.Fatal(closeErr)
		}
		if readErr == nil || bytes.Contains(body, []byte("xxxx")) {
			t.Fatal("integrity failure was not surfaced as an aborted response")
		}
	}
	if !drained() {
		t.Fatal("stream slot leaked after an integrity failure")
	}
	// Recorders cannot extend write deadlines; streaming must refuse to start.
	recorder := httptest.NewRecorder()
	request := httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/", nil)
	if err := store.serveVideo(recorder, request, row, "video/mp4", "inline", "video.mp4", "no-store", nil); !errors.Is(err, http.ErrNotSupported) || len(streamSlots) != 0 {
		t.Fatal("unsupported deadline renewal did not fail closed", err)
	}
}

// drained waits briefly for handlers that finished writing to return.
func drained() bool {
	for range 200 {
		if len(streamSlots) == 0 {
			return true
		}
		time.Sleep(10 * time.Millisecond)
	}
	return false
}

func TestAcquireBoundsWaiting(t *testing.T) {
	t.Parallel()
	slots := make(chan struct{}, 1)
	release, err := acquire(t.Context(), slots, time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = acquire(t.Context(), slots, 0); !errors.Is(err, errBusy) {
		t.Fatal("full semaphore did not report busy", err)
	}
	release()
	if len(slots) != 0 {
		t.Fatal("slot not released")
	}
}
